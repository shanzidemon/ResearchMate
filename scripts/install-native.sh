#!/bin/sh
set -eu
[ "$(uname -s)-$(uname -m)" = Darwin-arm64 ] || { echo "Use the Docker setup in README.md on this platform."; exit 1; }
mkdir -p .local/bin
fetch() {
  file=".local/$1"
  if [ ! -f "$file" ]; then curl --fail --location --silent --show-error --retry 2 "$2" -o "$file.part"; mv "$file.part" "$file"; fi
  printf "%s  %s\n" "$3" "$file" | shasum -a 256 --check --status
}
fetch auth.tar.gz https://github.com/supabase/auth/releases/download/v2.199.0/auth-v2.199.0-darwin-arm64.tar.gz e7badf9d61a3d666a814b3da8923cf19a6581707bdbee39f35988c05724b67b0
fetch rest.tar.xz https://github.com/PostgREST/postgrest/releases/download/v16.7/postgrest-v16.7-macos-aarch64.tar.xz 23d0bb45006eb59249e4f44f0b01e648f4af882da282f58fc96301909fc1beef
fetch mailpit.tar.gz https://github.com/axllent/mailpit/releases/download/v1.34.1/mailpit-darwin-arm64.tar.gz 78d38a3a625d52133cc1542fda6f2936eae9e27b21996b89ca777a85d906144e
tar -xzf .local/auth.tar.gz -C .local/bin
tar -xJf .local/rest.tar.xz -C .local/bin
tar -xzf .local/mailpit.tar.gz -C .local/bin mailpit
