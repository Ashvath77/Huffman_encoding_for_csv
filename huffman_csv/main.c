#include "app.h"

static void usage(const char *name)
{
    printf("Huffman CSV archive\n\n");
    printf("  %s compress input.csv output.hcsv [rows_per_block]\n", name);
    printf("  %s decompress input.hcsv output.csv\n", name);
    printf("  %s query input.hcsv start_time end_time\n", name);
    printf("  %s info input.hcsv\n\n", name);
    printf("  %s trace input.hcsv block_number (1-based)\n", name);
    puts("CSV rows need an integer timestamp in the first column and at least one value.");
    puts("Timestamps must be sorted. Equal timestamps are allowed.");
    puts("Optional header starts with time, timestamp, or time_in_seconds.");
    puts("Quoted timestamps and multiline CSV fields are not supported.");
    puts("Default block size: 1000 rows. Blocks are always Huffman encoded.");
    puts("Small blocks can grow because their trees and indexes take space.");
    puts("Query results go to stdout; query statistics go to stderr.");
    puts("Output files must not already exist.");
}

int main(int argc, char **argv)
{
    if (argc == 1 || (argc == 2 && strcmp(argv[1], "--help") == 0)) {
        usage(argv[0]);
        return EXIT_SUCCESS;
    }
    if (strcmp(argv[1], "compress") == 0 && (argc == 4 || argc == 5)) {
        uint32_t rows = argc == 5 ? parse_rows(argv[4]) : 1000;
        compress_csv(argv[2], argv[3], rows);
    } else if (strcmp(argv[1], "decompress") == 0 && argc == 4) {
        decompress_csv(argv[2], argv[3]);
    } else if (strcmp(argv[1], "query") == 0 && argc == 5) {
        query_csv(argv[2], parse_time(argv[3]), parse_time(argv[4]));
    } else if (strcmp(argv[1], "info") == 0 && argc == 3) {
        archive_info(argv[2]);
    } else if (strcmp(argv[1], "trace") == 0 && argc == 4) {
        trace_archive_block(argv[2], parse_rows(argv[3]));
    } else {
        usage(argv[0]);
        return EXIT_FAILURE;
    }
    return EXIT_SUCCESS;
}
