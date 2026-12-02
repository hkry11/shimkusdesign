# Pointing shimkusdesign.com at GitHub Pages

Do this at the company where the domain is registered (its DNS settings page).

## 1. Apex domain (shimkusdesign.com)

Delete any existing `A`/`AAAA` records for `@`, then add:

| Type | Host | Value |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| AAAA | @ | 2606:50c0:8000::153 |
| AAAA | @ | 2606:50c0:8001::153 |
| AAAA | @ | 2606:50c0:8002::153 |
| AAAA | @ | 2606:50c0:8003::153 |

## 2. www subdomain

| Type | Host | Value |
|---|---|---|
| CNAME | www | `<your-github-username>.github.io` |

## 3. In GitHub

1. Repo **Settings > Pages > Custom domain**: enter `shimkusdesign.com`, Save.
2. Wait for the DNS check to pass (minutes to a few hours), then tick **Enforce HTTPS**.
3. Account **Settings > Pages > Add a verified domain**: verify `shimkusdesign.com` with the TXT record GitHub shows. This stops anyone else from claiming the domain on GitHub.

## 4. Check

- `https://shimkusdesign.com` and `https://www.shimkusdesign.com` both load the site.
- Run the **Verify live site** workflow; it compares the live domain against Cargo.

Check the current values against GitHub's docs before changing DNS:
https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site
