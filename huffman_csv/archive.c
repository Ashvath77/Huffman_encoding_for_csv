#include "app.h"

static ssize_t read_line(FILE *fp, char **line, size_t *cap)
{
    size_t len = 0;
    int ch;
    if (!*cap) {
        *cap = 256;
        *line = mem_new(*cap);
    }
    while ((ch = fgetc(fp)) != EOF) {
        if (len == MAX_LINE)
            die("CSV line exceeds the 1 MB limit");
        if (len + 1 >= *cap) {
            size_t next = *cap > (MAX_LINE + 1) / 2 ? MAX_LINE + 1 : *cap * 2;
            *line = mem_grow(*line, next);
            *cap = next;
        }
        (*line)[len++] = (char)ch;
        if (ch == '\n')
            break;
    }
    if (ch == EOF && !len)
        return -1;
    if (len >= *cap) {
        *line = mem_grow(*line, len + 1);
        *cap = len + 1;
    }
    (*line)[len] = 0;
    return (ssize_t)len;
}

static Idx write_block(FILE *fp, Buf *raw, int64_t first, int64_t last)
{
    Packed pack = huff_pack(raw->data, raw->len);
    Idx idx = {0};
    idx.first = first;
    idx.last = last;
    idx.off = file_pos(fp);
    idx.raw = raw->len;
    put_num(fp, raw->len, 8);
    put_num(fp, pack.bits, 8);
    put_num(fp, pack.tree.len, 2);
    put_num(fp, hash_bytes(raw->data, raw->len), 4);
    put_bytes(fp, pack.tree.data, pack.tree.len);
    put_bytes(fp, pack.data.data, pack.data.len);
    idx.size = file_pos(fp) - idx.off;
    packed_free(&pack);
    return idx;
}

static void add_idx(Idx **idx, uint32_t *count, size_t *cap, Idx entry)
{
    if (*count == UINT32_MAX)
        die("too many blocks");
    if (*count == *cap) {
        size_t next = *cap ? *cap * 2 : 32;
        if (next < *cap || next > SIZE_MAX / sizeof(**idx))
            die("block index is too large");
        *idx = mem_grow(*idx, next * sizeof(**idx));
        *cap = next;
    }
    (*idx)[(*count)++] = entry;
}

static void copy_file(FILE *src, FILE *dst)
{
    unsigned char buf[65536];
    size_t len;
    while ((len = fread(buf, 1, sizeof(buf), src)) != 0)
        put_bytes(dst, buf, len);
    if (ferror(src))
        die("could not read temporary blocks");
}

void compress_csv(const char *src, const char *dst, uint32_t block_rows)
{
    FILE *in = fopen(src, "rb");
    if (!in)
        die("could not open input CSV");
    FILE *tmp = tmpfile();
    if (!tmp)
        die("could not create temporary block storage");
    Idx *idx = NULL;
    uint32_t count = 0;
    size_t idx_cap = 0;
    Buf raw = {0};
    Buf hdr = {0};
    char *line = NULL;
    size_t line_cap = 0;
    ssize_t len;
    uint64_t rows = 0;
    uint64_t line_no = 0;
    uint64_t orig = 0;
    uint32_t in_block = 0;
    int64_t first = 0;
    int64_t prev = 0;
    while ((len = read_line(in, &line, &line_cap)) >= 0) {
        line_no++;
        if ((size_t)len > MAX_LINE)
            die("CSV line exceeds the 1 MB limit");
        int64_t time;
        if (line_no == 1 && row_header((unsigned char *)line, (size_t)len)) {
            buf_add(&hdr, line, (size_t)len);
            orig += (uint64_t)len;
            continue;
        }
        if (!row_time((unsigned char *)line, (size_t)len, &time)) {
            fprintf(stderr, "Invalid CSV row at line %" PRIu64 "\n", line_no);
            die("expected an integer timestamp, a comma, and a value");
        }
        if (rows && time < prev)
            die("timestamps must be in nondecreasing order");
        if ((size_t)len > MAX_BLOCK - raw.len)
            die("block exceeds 64 MB; use fewer rows per block");
        if (!in_block)
            first = time;
        buf_add(&raw, line, (size_t)len);
        prev = time;
        rows++;
        orig += (uint64_t)len;
        in_block++;
        if (in_block == block_rows) {
            add_idx(&idx, &count, &idx_cap, write_block(tmp, &raw, first, prev));
            raw.len = 0;
            in_block = 0;
        }
    }
    if (ferror(in))
        die("could not read CSV input");
    if (in_block)
        add_idx(&idx, &count, &idx_cap, write_block(tmp, &raw, first, prev));
    fclose(in);
    free(line);
    uint64_t base = FILE_HEAD + hdr.len + (uint64_t)count * IDX_SIZE;
    FILE *out = new_output(dst);
    put_bytes(out, "HCSV", 4);
    put_num(out, 1, 1);
    put_num(out, count, 4);
    put_num(out, rows, 8);
    put_num(out, hdr.len, 4);
    put_bytes(out, hdr.data, hdr.len);
    for (uint32_t i = 0; i < count; i++) {
        put_num(out, (uint64_t)idx[i].first, 8);
        put_num(out, (uint64_t)idx[i].last, 8);
        put_num(out, base + idx[i].off, 8);
        put_num(out, idx[i].size, 8);
        put_num(out, idx[i].raw, 8);
    }
    file_seek(tmp, 0);
    copy_file(tmp, out);
    uint64_t stored = file_pos(out);
    finish_output(out);
    fclose(tmp);
    free(idx);
    buf_free(&raw);
    buf_free(&hdr);
    printf("Created %s\n", dst);
    printf("Rows: %" PRIu64 " | Blocks: %" PRIu32 "\n", rows, count);
    printf("Original: %" PRIu64 " bytes | Archive: %" PRIu64 " bytes\n", orig, stored);
    if (orig)
        printf("Space saved: %.2f%% (includes all metadata)\n",
               100.0 * (1.0 - (double)stored / (double)orig));
}

static Archive open_archive(const char *path)
{
    Archive arc = {0};
    arc.fp = fopen(path, "rb");
    if (!arc.fp)
        die("could not open archive");
    arc.size = file_size(arc.fp);
    if (arc.size < FILE_HEAD)
        die("file is too short to be an HCSV archive");
    unsigned char magic[4];
    get_bytes(arc.fp, magic, 4);
    if (memcmp(magic, "HCSV", 4) || get_num(arc.fp, 1) != 1)
        die("unsupported archive format or version");
    arc.count = (uint32_t)get_num(arc.fp, 4);
    arc.rows = get_num(arc.fp, 8);
    uint64_t hdr_len = get_num(arc.fp, 4);
    if (hdr_len > MAX_LINE || hdr_len > arc.size - FILE_HEAD)
        die("invalid CSV header size");
    uint64_t base = FILE_HEAD + hdr_len + (uint64_t)arc.count * IDX_SIZE;
    if (base > arc.size || (uint64_t)arc.count * sizeof(Idx) > SIZE_MAX)
        die("invalid block index size");
    if ((!arc.count && arc.rows) || (arc.count && arc.rows < arc.count))
        die("invalid row count");
    arc.hdr.len = (size_t)hdr_len;
    arc.hdr.cap = arc.hdr.len;
    arc.hdr.data = mem_new(arc.hdr.len);
    get_bytes(arc.fp, arc.hdr.data, arc.hdr.len);
    if (arc.hdr.len && !row_header(arc.hdr.data, arc.hdr.len))
        die("invalid CSV header");
    arc.idx = mem_new((size_t)arc.count * sizeof(*arc.idx));
    uint64_t next = base;
    for (uint32_t i = 0; i < arc.count; i++) {
        Idx *entry = &arc.idx[i];
        entry->first = signed_num(get_num(arc.fp, 8));
        entry->last = signed_num(get_num(arc.fp, 8));
        entry->off = get_num(arc.fp, 8);
        entry->size = get_num(arc.fp, 8);
        entry->raw = get_num(arc.fp, 8);
        if (entry->first > entry->last || entry->off != next ||
            entry->off > arc.size || entry->size > arc.size - entry->off ||
            entry->size < BLOCK_HEAD + 2 || !entry->raw || entry->raw > MAX_BLOCK)
            die("invalid block index entry");
        if (i && arc.idx[i - 1].last > entry->first)
            die("block times are not sorted");
        next = entry->off + entry->size;
    }
    if (next != arc.size)
        die("unexpected bytes after archive blocks");
    return arc;
}

static void close_archive(Archive *arc)
{
    fclose(arc->fp);
    free(arc->idx);
    buf_free(&arc->hdr);
}

static Buf read_block(Archive *arc, uint32_t num)
{
    Idx *idx = &arc->idx[num];
    file_seek(arc->fp, idx->off);
    uint64_t raw_len = get_num(arc->fp, 8);
    uint64_t bits = get_num(arc->fp, 8);
    size_t tree_len = (size_t)get_num(arc->fp, 2);
    uint32_t hash = (uint32_t)get_num(arc->fp, 4);
    if (raw_len != idx->raw || !tree_len || tree_len > MAX_TREE ||
        bits < raw_len || bits > raw_len * 255)
        die("invalid block metadata");
    uint64_t data_len = (bits + 7) / 8;
    if (BLOCK_HEAD + tree_len + data_len != idx->size || data_len > SIZE_MAX)
        die("block lengths do not match the index");
    unsigned char tree[MAX_TREE];
    get_bytes(arc->fp, tree, tree_len);
    unsigned char *data = mem_new((size_t)data_len);
    get_bytes(arc->fp, data, (size_t)data_len);
    Buf raw = huff_unpack(tree, tree_len, data, (size_t)data_len, bits, (size_t)raw_len);
    free(data);
    if (hash_bytes(raw.data, raw.len) != hash)
        die("block checksum failed; archive is damaged");
    return raw;
}

static uint64_t scan_rows(Buf *raw, const Idx *idx, FILE *out,
                          int filter, int64_t from, int64_t to)
{
    size_t pos = 0;
    uint64_t rows = 0;
    uint64_t matched = 0;
    int64_t first = 0;
    int64_t prev = 0;
    while (pos < raw->len) {
        size_t end = pos;
        while (end < raw->len && raw->data[end] != '\n')
            end++;
        if (end < raw->len)
            end++;
        int64_t time;
        if (!row_time(raw->data + pos, end - pos, &time))
            die("decoded block contains an invalid CSV row");
        if (rows && time < prev)
            die("decoded timestamps are not sorted");
        if (!rows)
            first = time;
        prev = time;
        rows++;
        if (!filter || (time >= from && time <= to)) {
            put_bytes(out, raw->data + pos, end - pos);
            matched++;
        }
        pos = end;
    }
    if (!rows || first != idx->first || prev != idx->last)
        die("decoded timestamps do not match the index");
    return matched;
}

void decompress_csv(const char *src, const char *dst)
{
    Archive arc = open_archive(src);
    FILE *out = new_output(dst);
    put_bytes(out, arc.hdr.data, arc.hdr.len);
    uint64_t rows = 0;
    for (uint32_t i = 0; i < arc.count; i++) {
        Buf raw = read_block(&arc, i);
        rows += scan_rows(&raw, &arc.idx[i], out, 0, 0, 0);
        buf_free(&raw);
    }
    if (rows != arc.rows)
        die("decoded row count does not match the header");
    finish_output(out);
    close_archive(&arc);
    printf("Restored %" PRIu64 " rows to %s\n", rows, dst);
}

static uint32_t find_block(const Archive *arc, int64_t from)
{
    uint32_t low = 0;
    uint32_t high = arc->count;
    while (low < high) {
        uint32_t mid = low + (high - low) / 2;
        if (arc->idx[mid].last < from)
            low = mid + 1;
        else
            high = mid;
    }
    return low;
}

void query_csv(const char *src, int64_t from, int64_t to)
{
    if (from > to)
        die("start time must not exceed end time");
    Archive arc = open_archive(src);
    uint32_t start = find_block(&arc, from);
    uint32_t read = 0;
    uint64_t rows = 0;
    uint64_t decoded = 0;
    uint64_t fetched = 0;
    put_bytes(stdout, arc.hdr.data, arc.hdr.len);
    for (uint32_t i = start; i < arc.count && arc.idx[i].first <= to; i++) {
        Buf raw = read_block(&arc, i);
        rows += scan_rows(&raw, &arc.idx[i], stdout, 1, from, to);
        decoded += raw.len;
        fetched += arc.idx[i].size;
        read++;
        buf_free(&raw);
    }
    if (fflush(stdout) != 0)
        die("could not write query results");
    fprintf(stderr, "Matched %" PRIu64 " rows | Decoded %" PRIu32 "/%" PRIu32
            " blocks | Block bytes read: %" PRIu64 " | Original bytes decoded: %" PRIu64 "\n",
            rows, read, arc.count, fetched, decoded);
    close_archive(&arc);
}

void archive_info(const char *src)
{
    Archive arc = open_archive(src);
    uint64_t raw = arc.hdr.len;
    uint64_t payload = 0;
    uint64_t trees = 0;
    printf("Format: HCSV v1 | Rows: %" PRIu64 " | Blocks: %" PRIu32 "\n",
           arc.rows, arc.count);
    printf("%-7s %-15s %-15s %-12s %-12s %-12s %-12s\n",
           "Block", "First time", "Last time", "Offset", "Raw bytes", "Stored", "Bits");
    for (uint32_t i = 0; i < arc.count; i++) {
        Idx *idx = &arc.idx[i];
        file_seek(arc.fp, idx->off);
        uint64_t raw_len = get_num(arc.fp, 8);
        uint64_t bits = get_num(arc.fp, 8);
        uint64_t tree_len = get_num(arc.fp, 2);
        if (raw_len != idx->raw || !tree_len || tree_len > MAX_TREE ||
            bits < raw_len || bits > raw_len * 255 ||
            BLOCK_HEAD + tree_len + (bits + 7) / 8 != idx->size)
            die("invalid block metadata");
        printf("%-7" PRIu32 " %-15" PRId64 " %-15" PRId64 " %-12" PRIu64
               " %-12" PRIu64 " %-12" PRIu64 " %-12" PRIu64 "\n",
               i, idx->first, idx->last, idx->off, idx->raw, idx->size, bits);
        raw += idx->raw;
        payload += (bits + 7) / 8;
        trees += tree_len;
    }
    printf("Original: %" PRIu64 " bytes\n", raw);
    printf("Archive:  %" PRIu64 " bytes\n", arc.size);
    printf("Payload:  %" PRIu64 " bytes | Trees: %" PRIu64
           " bytes | Headers and index: %" PRIu64 " bytes\n",
           payload, trees, arc.size - payload - trees);
    if (raw)
        printf("Space saved: %.2f%%\n", 100.0 * (1.0 - (double)arc.size / (double)raw));
    puts("Info reads metadata only; decompression verifies every block checksum.");
    close_archive(&arc);
}

void trace_archive_block(const char *src, uint32_t block_number)
{
    Archive arc = open_archive(src);
    if (!block_number || block_number > arc.count)
        die("block number is outside the archive index");
    Buf raw = read_block(&arc, block_number - 1);
    huff_trace(raw.data, raw.len);
    buf_free(&raw);
    close_archive(&arc);
}
