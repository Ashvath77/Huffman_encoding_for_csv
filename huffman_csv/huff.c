#include "app.h"

#define MAP_SIZE 257

typedef struct Item {
    unsigned char ch;
    uint64_t freq;
    struct Item *next;
} Item;

typedef struct {
    Item *bins[MAP_SIZE];
} Map;

typedef struct {
    Node *items[256];
    size_t len;
} Heap;

typedef struct {
    Node *node;
    Code code;
} Step;

typedef struct {
    const unsigned char *data;
    size_t len;
    size_t pos;
    unsigned int leaves;
    unsigned char seen[256];
} TreeReader;

static int trace_enabled;
static int trace_first_merge;

static size_t map_slot(unsigned char ch)
{
    return ((size_t)ch * 31u) % MAP_SIZE;
}

static void map_count(Map *map, unsigned char ch)
{
    size_t slot = map_slot(ch);
    for (Item *item = map->bins[slot]; item; item = item->next) {
        if (item->ch == ch) {
            item->freq++;
            return;
        }
    }
    Item *item = mem_new(sizeof(*item));
    item->ch = ch;
    item->freq = 1;
    item->next = map->bins[slot];
    map->bins[slot] = item;
}

static void map_free(Map *map)
{
    for (size_t i = 0; i < MAP_SIZE; i++) {
        Item *item = map->bins[i];
        while (item) {
            Item *next = item->next;
            free(item);
            item = next;
        }
    }
}

static Node *node_new(int ch, uint64_t freq, Node *left, Node *right)
{
    Node *node = mem_new(sizeof(*node));
    node->ch = ch;
    node->freq = freq;
    node->left = left;
    node->right = right;
    node->low = ch;
    if (left && right)
        node->low = left->low < right->low ? left->low : right->low;
    return node;
}

static void tree_free(Node *node)
{
    if (!node)
        return;
    tree_free(node->left);
    tree_free(node->right);
    free(node);
}

static int comes_first(const Node *a, const Node *b)
{
    if (a->freq != b->freq)
        return a->freq < b->freq;
    return a->low < b->low;
}

static void heap_push(Heap *heap, Node *node)
{
    if (heap->len == 256)
        die("heap is full");
    size_t pos = heap->len++;
    while (pos) {
        size_t parent = (pos - 1) / 2;
        if (!comes_first(node, heap->items[parent]))
            break;
        heap->items[pos] = heap->items[parent];
        pos = parent;
    }
    heap->items[pos] = node;
}

static Node *heap_pop(Heap *heap)
{
    if (!heap->len)
        die("heap is empty");
    Node *first = heap->items[0];
    Node *last = heap->items[--heap->len];
    size_t pos = 0;
    while (2 * pos + 1 < heap->len) {
        size_t child = 2 * pos + 1;
        if (child + 1 < heap->len &&
            comes_first(heap->items[child + 1], heap->items[child]))
            child++;
        if (!comes_first(heap->items[child], last))
            break;
        heap->items[pos] = heap->items[child];
        pos = child;
    }
    if (heap->len)
        heap->items[pos] = last;
    return first;
}

static Node *build_tree(const unsigned char *data, size_t len)
{
    Map map = {0};
    Heap heap = {0};
    for (size_t i = 0; i < len; i++)
        map_count(&map, data[i]);
    for (size_t i = 0; i < MAP_SIZE; i++)
        for (Item *item = map.bins[i]; item; item = item->next)
            heap_push(&heap, node_new(item->ch, item->freq, NULL, NULL));
    map_free(&map);
    while (heap.len > 1) {
        Node *left = heap_pop(&heap);
        Node *right = heap_pop(&heap);
        if (trace_enabled) {
            if (!trace_first_merge)
                putchar(',');
            printf("{\"left\":{\"symbol\":%d,\"frequency\":%" PRIu64
                   "},\"right\":{\"symbol\":%d,\"frequency\":%" PRIu64
                   "},\"frequency\":%" PRIu64 "}",
                   left->ch, left->freq, right->ch, right->freq,
                   left->freq + right->freq);
            trace_first_merge = 0;
        }
        heap_push(&heap, node_new(-1, left->freq + right->freq, left, right));
    }
    return heap.len ? heap_pop(&heap) : NULL;
}

static void make_codes(Node *root, Code codes[256])
{
    Step *stack = mem_new(511 * sizeof(*stack));
    size_t top = 0;
    if (root)
        stack[top++].node = root;
    while (top) {
        Step step = stack[--top];
        if (step.node->ch >= 0) {
            if (!step.code.len)
                step.code.len = 1;
            codes[step.node->ch] = step.code;
            continue;
        }
        if (step.code.len >= 255 || top + 2 > 511)
            die("Huffman tree is too deep");
        Step right = step;
        right.node = step.node->right;
        right.code.bits[right.code.len++] = 1;
        stack[top++] = right;
        step.node = step.node->left;
        step.code.bits[step.code.len++] = 0;
        stack[top++] = step;
    }
    free(stack);
}

static void save_tree(Node *root, Buf *buf)
{
    Node *stack[511];
    size_t top = 0;
    if (root)
        stack[top++] = root;
    while (top) {
        Node *node = stack[--top];
        unsigned char marker = node->ch >= 0 ? 1 : 0;
        buf_add(buf, &marker, 1);
        if (marker) {
            unsigned char ch = (unsigned char)node->ch;
            buf_add(buf, &ch, 1);
        } else {
            stack[top++] = node->right;
            stack[top++] = node->left;
        }
    }
}

static Node *load_tree(TreeReader *reader, unsigned int depth)
{
    if (depth > 255 || reader->pos >= reader->len)
        die("invalid Huffman tree");
    unsigned char marker = reader->data[reader->pos++];
    if (marker == 1) {
        if (reader->pos >= reader->len || reader->leaves == 256)
            die("invalid Huffman leaf");
        unsigned char ch = reader->data[reader->pos++];
        if (reader->seen[ch])
            die("duplicate symbol in Huffman tree");
        reader->seen[ch] = 1;
        reader->leaves++;
        return node_new(ch, 0, NULL, NULL);
    }
    if (marker != 0)
        die("invalid tree marker");
    Node *left = load_tree(reader, depth + 1);
    Node *right = load_tree(reader, depth + 1);
    return node_new(-1, 0, left, right);
}

Packed huff_pack(const unsigned char *data, size_t len)
{
    Packed pack = {0};
    if (!len)
        return pack;
    Node *root = build_tree(data, len);
    Code *codes = mem_new(256 * sizeof(*codes));
    make_codes(root, codes);
    save_tree(root, &pack.tree);
    for (size_t i = 0; i < len; i++)
        pack.bits += codes[data[i]].len;
    pack.data.len = (size_t)((pack.bits + 7) / 8);
    pack.data.cap = pack.data.len;
    pack.data.data = mem_new(pack.data.len);
    uint64_t pos = 0;
    for (size_t i = 0; i < len; i++) {
        Code *code = &codes[data[i]];
        for (unsigned int j = 0; j < code->len; j++, pos++)
            if (code->bits[j])
                pack.data.data[pos / 8] |= (unsigned char)(1u << (7 - pos % 8));
    }
    free(codes);
    tree_free(root);
    return pack;
}

void huff_trace(const unsigned char *data, size_t len)
{
    uint64_t freq[256] = {0};
    for (size_t i = 0; i < len; i++)
        freq[data[i]]++;

    printf("{\"frequencies\":[");
    int first = 1;
    for (unsigned int ch = 0; ch < 256; ch++) {
        if (!freq[ch])
            continue;
        if (!first)
            putchar(',');
        printf("{\"symbol\":%u,\"frequency\":%" PRIu64 "}", ch, freq[ch]);
        first = 0;
    }
    printf("],\"merges\":[");
    trace_enabled = 1;
    trace_first_merge = 1;
    Node *root = build_tree(data, len);
    trace_enabled = 0;

    Code *codes = mem_new(256 * sizeof(*codes));
    make_codes(root, codes);
    uint64_t bit_count = 0;
    for (size_t i = 0; i < len; i++)
        bit_count += codes[data[i]].len;

    printf("],\"codes\":[");
    first = 1;
    for (unsigned int ch = 0; ch < 256; ch++) {
        if (!freq[ch])
            continue;
        if (!first)
            putchar(',');
        printf("{\"symbol\":%u,\"bits\":\"", ch);
        for (unsigned int j = 0; j < codes[ch].len; j++)
            putchar(codes[ch].bits[j] ? '1' : '0');
        printf("\"}");
        first = 0;
    }
    char preview[193];
    size_t preview_len = 0;
    for (size_t i = 0; i < len && preview_len < sizeof(preview) - 1; i++) {
        Code *code = &codes[data[i]];
        for (unsigned int j = 0; j < code->len && preview_len < sizeof(preview) - 1; j++)
            preview[preview_len++] = code->bits[j] ? '1' : '0';
    }
    preview[preview_len] = 0;
    printf("],\"bitCount\":%" PRIu64 ",\"packedBytes\":%" PRIu64
           ",\"encodedPreview\":\"%s\"}\n",
           bit_count, (bit_count + 7) / 8, preview);
    free(codes);
    tree_free(root);
}

Buf huff_unpack(const unsigned char *tree, size_t tree_len,
                const unsigned char *data, size_t data_len,
                uint64_t bits, size_t raw_len)
{
    Buf out = {0};
    if (!raw_len || raw_len > MAX_BLOCK || !tree_len || tree_len > MAX_TREE ||
        bits < raw_len || bits > (uint64_t)raw_len * 255 ||
        data_len != (bits + 7) / 8)
        die("invalid compressed block sizes");
    if (bits % 8) {
        unsigned int pad = 8 - (unsigned int)(bits % 8);
        if (data[data_len - 1] & ((1u << pad) - 1))
            die("invalid padding bits");
    }
    TreeReader reader = {0};
    reader.data = tree;
    reader.len = tree_len;
    Node *root = load_tree(&reader, 0);
    if (reader.pos != tree_len)
        die("extra bytes after Huffman tree");
    out.data = mem_new(raw_len);
    out.cap = raw_len;
    if (root->ch >= 0) {
        if (bits != raw_len)
            die("invalid single-symbol block");
        for (size_t i = 0; i < data_len; i++)
            if (data[i])
                die("invalid single-symbol code");
        memset(out.data, root->ch, raw_len);
        out.len = raw_len;
    } else {
        Node *node = root;
        for (uint64_t pos = 0; pos < bits; pos++) {
            unsigned int bit = (data[pos / 8] >> (7 - pos % 8)) & 1u;
            node = bit ? node->right : node->left;
            if (node->ch >= 0) {
                if (out.len == raw_len)
                    die("block decodes beyond its recorded size");
                out.data[out.len++] = (unsigned char)node->ch;
                node = root;
            }
        }
        if (node != root || out.len != raw_len)
            die("incomplete Huffman payload");
    }
    tree_free(root);
    return out;
}

void packed_free(Packed *pack)
{
    buf_free(&pack->tree);
    buf_free(&pack->data);
    pack->bits = 0;
}
