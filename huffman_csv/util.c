#include "app.h"

static const char *pending;

static void clean_output(void)
{
    if (pending)
        remove(pending);
}

void die(const char *msg)
{
    fprintf(stderr, "Error: %s\n", msg);
    exit(EXIT_FAILURE);
}

void *mem_new(size_t size)
{
    void *ptr = calloc(1, size ? size : 1);
    if (!ptr)
        die("not enough memory");
    return ptr;
}

void *mem_grow(void *ptr, size_t size)
{
    void *next = realloc(ptr, size ? size : 1);
    if (!next)
        die("not enough memory");
    return next;
}

void buf_add(Buf *buf, const void *data, size_t len)
{
    if (len > SIZE_MAX - buf->len)
        die("buffer is too large");
    size_t need = buf->len + len;
    if (need > buf->cap) {
        size_t cap = buf->cap ? buf->cap : 256;
        while (cap < need) {
            if (cap > SIZE_MAX / 2) {
                cap = need;
                break;
            }
            cap *= 2;
        }
        buf->data = mem_grow(buf->data, cap);
        buf->cap = cap;
    }
    if (len)
        memcpy(buf->data + buf->len, data, len);
    buf->len = need;
}

void buf_free(Buf *buf)
{
    free(buf->data);
    memset(buf, 0, sizeof(*buf));
}

void put_bytes(FILE *fp, const void *data, size_t len)
{
    if (len && fwrite(data, 1, len, fp) != len)
        die("could not write output");
}

void get_bytes(FILE *fp, void *data, size_t len)
{
    if (len && fread(data, 1, len, fp) != len)
        die("file is incomplete or could not be read");
}

void put_num(FILE *fp, uint64_t num, unsigned int bytes)
{
    for (unsigned int i = 0; i < bytes; i++) {
        unsigned char ch = (unsigned char)(num & 255u);
        put_bytes(fp, &ch, 1);
        num >>= 8;
    }
}

uint64_t get_num(FILE *fp, unsigned int bytes)
{
    uint64_t num = 0;
    for (unsigned int i = 0; i < bytes; i++) {
        unsigned char ch;
        get_bytes(fp, &ch, 1);
        num |= (uint64_t)ch << (8 * i);
    }
    return num;
}

uint64_t file_pos(FILE *fp)
{
    off_t pos = ftello(fp);
    if (pos < 0)
        die("could not get file position");
    return (uint64_t)pos;
}

void file_seek(FILE *fp, uint64_t off)
{
    if (off > INT64_MAX || fseeko(fp, (off_t)off, SEEK_SET) != 0)
        die("could not seek in file");
}

uint64_t file_size(FILE *fp)
{
    uint64_t pos = file_pos(fp);
    if (fseeko(fp, 0, SEEK_END) != 0)
        die("could not measure file");
    uint64_t size = file_pos(fp);
    file_seek(fp, pos);
    return size;
}

FILE *new_output(const char *path)
{
    FILE *fp = fopen(path, "wbx");
    if (!fp) {
        fprintf(stderr, "Cannot create %s: %s\n", path, strerror(errno));
        die("choose a new output path; existing files are not overwritten");
    }
    pending = path;
    if (atexit(clean_output) != 0) {
        fclose(fp);
        remove(path);
        die("could not register output cleanup");
    }
    return fp;
}

void finish_output(FILE *fp)
{
    if (fclose(fp) != 0)
        die("could not finish output");
    pending = NULL;
}

uint32_t hash_bytes(const unsigned char *data, size_t len)
{
    uint32_t hash = UINT32_C(2166136261);
    for (size_t i = 0; i < len; i++) {
        hash ^= data[i];
        hash *= UINT32_C(16777619);
    }
    return hash;
}

static size_t field_len(const unsigned char *line, size_t len)
{
    size_t pos = 0;
    while (pos < len && line[pos] != ',')
        pos++;
    return pos;
}

int row_time(const unsigned char *line, size_t len, int64_t *time)
{
    if (!len || memchr(line, 0, len))
        return 0;
    size_t end = field_len(line, len);
    if (end == len || end == 0 || end >= 64)
        return 0;
    size_t rest = len;
    while (rest && (line[rest - 1] == '\r' || line[rest - 1] == '\n'))
        rest--;
    if (rest <= end + 1)
        return 0;
    char text[64];
    memcpy(text, line, end);
    text[end] = 0;
    char *tail;
    errno = 0;
    long long num = strtoll(text, &tail, 10);
    if (tail == text || errno == ERANGE || num < INT64_MIN || num > INT64_MAX)
        return 0;
    while (*tail == ' ' || *tail == '\t')
        tail++;
    if (*tail)
        return 0;
    *time = (int64_t)num;
    return 1;
}

int row_header(const unsigned char *line, size_t len)
{
    size_t end = field_len(line, len);
    if (end == len || memchr(line, 0, len))
        return 0;
    const char *names[] = {"time", "timestamp", "time_in_seconds"};
    for (size_t i = 0; i < sizeof(names) / sizeof(names[0]); i++)
        if (strlen(names[i]) == end && memcmp(line, names[i], end) == 0)
            return 1;
    return 0;
}

int64_t parse_time(const char *text)
{
    char *tail;
    errno = 0;
    long long num = strtoll(text, &tail, 10);
    if (!*text || *tail || errno == ERANGE || num < INT64_MIN || num > INT64_MAX)
        die("time must be a signed 64-bit integer");
    return (int64_t)num;
}

uint32_t parse_rows(const char *text)
{
    int64_t num = parse_time(text);
    if (num < 1 || num > 1000000)
        die("rows per block must be between 1 and 1000000");
    return (uint32_t)num;
}

int64_t signed_num(uint64_t num)
{
    if (num <= INT64_MAX)
        return (int64_t)num;
    return -1 - (int64_t)(UINT64_MAX - num);
}
