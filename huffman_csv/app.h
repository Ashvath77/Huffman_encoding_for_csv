#ifndef APP_H
#define APP_H

#define _POSIX_C_SOURCE 200809L
#include <errno.h>
#include <inttypes.h>
#include <limits.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/types.h>

#define MAX_BLOCK (64u * 1024u * 1024u)
#define MAX_LINE (1024u * 1024u)
#define MAX_TREE 767u
#define FILE_HEAD 21u
#define IDX_SIZE 40u
#define BLOCK_HEAD 22u

typedef struct {
    unsigned char *data;
    size_t len;
    size_t cap;
} Buf;

typedef struct Node {
    uint64_t freq;
    int ch;
    int low;
    struct Node *left;
    struct Node *right;
} Node;

typedef struct {
    unsigned char bits[256];
    unsigned int len;
} Code;

typedef struct {
    Buf tree;
    Buf data;
    uint64_t bits;
} Packed;

typedef struct {
    int64_t first;
    int64_t last;
    uint64_t off;
    uint64_t size;
    uint64_t raw;
} Idx;

typedef struct {
    FILE *fp;
    Idx *idx;
    uint32_t count;
    uint64_t rows;
    uint64_t size;
    Buf hdr;
} Archive;

void die(const char *msg);
void *mem_new(size_t size);
void *mem_grow(void *ptr, size_t size);
void buf_add(Buf *buf, const void *data, size_t len);
void buf_free(Buf *buf);
void put_bytes(FILE *fp, const void *data, size_t len);
void get_bytes(FILE *fp, void *data, size_t len);
void put_num(FILE *fp, uint64_t num, unsigned int bytes);
uint64_t get_num(FILE *fp, unsigned int bytes);
uint64_t file_pos(FILE *fp);
void file_seek(FILE *fp, uint64_t off);
uint64_t file_size(FILE *fp);
FILE *new_output(const char *path);
void finish_output(FILE *fp);
uint32_t hash_bytes(const unsigned char *data, size_t len);
int row_time(const unsigned char *line, size_t len, int64_t *time);
int row_header(const unsigned char *line, size_t len);
int64_t parse_time(const char *text);
uint32_t parse_rows(const char *text);
int64_t signed_num(uint64_t num);
Packed huff_pack(const unsigned char *data, size_t len);
void huff_trace(const unsigned char *data, size_t len);
Buf huff_unpack(const unsigned char *tree, size_t tree_len,
                const unsigned char *data, size_t data_len,
                uint64_t bits, size_t raw_len);
void packed_free(Packed *pack);
void compress_csv(const char *src, const char *dst, uint32_t block_rows);
void decompress_csv(const char *src, const char *dst);
void query_csv(const char *src, int64_t from, int64_t to);
void archive_info(const char *src);
void trace_archive_block(const char *src, uint32_t block_number);

#endif
