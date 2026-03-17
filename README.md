# Video Watch Data Parser

Cleans a dirty CSV of video watch data and outputs a cleaned CSV and JSON file.

## Requirements

- Node.js installed
- Zod installed (`npm install zod`)

## Usage
```bash
node clean.js <inputFile> <outputDir>
```

## Arguments

| Argument | Description | Example |
|----------|-------------|---------|
| `inputFile` | Path to the dirty CSV file you want to clean | `dirty_data_practise.csv` |
| `outputDir` | Folder to write the cleaned files into (created if it doesn't exist) | `./output` |

## Example
```bash
node clean.js dirty_data_practise.csv ./output
```

This will create:
```
output/
  clean_video_data.csv
  clean_video_data.json
```

## What It Cleans

- Normalizes name and team capitalization
- Standardizes dates to YYYY-MM-DD across four input formats
- Removes invalid dates (impossible months/days)
- Converts watch time text (e.g. "30 mins") to numbers
- Removes negative watch times
- Converts N/A and whitespace-only feedback to null
- Handles missing fields across all columns