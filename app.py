import os
import re
import json
import html as html_lib
from urllib.parse import quote_plus, urlparse, parse_qs, unquote
from fastapi import FastAPI, Query, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import httpx
from bs4 import BeautifulSoup

app = FastAPI(title="CifraMaster API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
}

ALLOWED_DOMAINS = (
    "cifraclub.com.br",
    "m.cifraclub.com.br",
    "e-chords.com",
    "www.e-chords.com",
    "tabs.ultimate-guitar.com",
    "ultimate-guitar.com",
    "www.letras.mus.br",
    "letras.mus.br",
)


# ---- STATIC / PWA ROUTES ----
@app.get("/")
async def serve_index():
    return FileResponse(os.path.join(BASE_DIR, "index.html"), media_type="text/html")


@app.get("/index.html")
async def serve_index_explicit():
    return FileResponse(os.path.join(BASE_DIR, "index.html"), media_type="text/html")


@app.get("/manifest.json")
async def serve_manifest():
    return FileResponse(
        os.path.join(BASE_DIR, "manifest.json"),
        media_type="application/manifest+json",
    )


@app.get("/sw.js")
async def serve_sw():
    return FileResponse(
        os.path.join(BASE_DIR, "sw.js"),
        media_type="application/javascript",
    )


@app.get("/api/health")
async def health():
    return {"status": "ok"}


# ---- SEARCH HELPERS ----
async def search_cifraclub_solr(client: httpx.AsyncClient, q: str):
    results = []
    url = f"https://solr.sscdn.co/cc/h2/?q={quote_plus(q)}"
    try:
        resp = await client.get(url, headers=HEADERS, timeout=10.0)
        if resp.status_code != 200:
            return results
        raw = resp.text.strip()
        # Strip JSONP wrapper if present
        if not raw.startswith("{"):
            m = re.search(r"(\{.*\})", raw, re.DOTALL)
            if m:
                raw = m.group(1)
        data = json.loads(raw)
        docs = data.get("response", {}).get("docs", [])
        for d in docs:
            t = str(d.get("t", ""))
            # t == "2" is usually a song in Cifra Club Solr
            dns = d.get("dns") or ""
            slug = d.get("url") or ""
            title = d.get("txt") or ""
            artist = d.get("art") or ""
            if dns and slug and title:
                full_url = f"https://www.cifraclub.com.br/{dns}/{slug}/"
                results.append({
                    "title": title.strip(),
                    "artist": artist.strip() or dns.replace("-", " ").title(),
                    "source": "Cifra Club",
                    "url": full_url,
                })
                if len(results) >= 15:
                    break
    except Exception:
        pass
    return results


async def search_duckduckgo(client: httpx.AsyncClient, q: str, site: str, source_name: str):
    results = []
    query = f"site:{site} {q}"
    url = f"https://html.duckduckgo.com/html/?q={quote_plus(query)}"
    try:
        resp = await client.get(url, headers=HEADERS, timeout=10.0, follow_redirects=True)
        if resp.status_code != 200:
            return results
        soup = BeautifulSoup(resp.text, "html.parser")
        for a in soup.select("a.result__a"):
            href = a.get("href") or ""
            if "uddg=" in href:
                qs = parse_qs(urlparse(href).query)
                href = unquote(qs.get("uddg", [""])[0])
            if not href.startswith("http"):
                continue
            parsed = urlparse(href)
            if site not in (parsed.netloc or ""):
                continue
            raw_title = a.get_text(" ", strip=True)
            # Clean common suffixes
            clean = re.sub(
                r"\s*[-|–]\s*(Cifra Club|E-Chords|Ultimate Guitar|Letras\.mus\.br).*$",
                "",
                raw_title,
                flags=re.IGNORECASE,
            ).strip()
            parts = re.split(r"\s+[-–]\s+", clean, maxsplit=1)
            title = parts[0].strip() if parts else clean
            artist = parts[1].strip() if len(parts) > 1 else source_name
            results.append({
                "title": title or raw_title,
                "artist": artist,
                "source": source_name,
                "url": href,
            })
            if len(results) >= 10:
                break
    except Exception:
        pass
    return results


@app.get("/api/search")
async def api_search(
    q: str = Query(..., min_length=1),
    source: str = Query("Todos"),
):
    q = q.strip()
    results = []
    seen_urls = set()

    def add_unique(items):
        for it in items:
            u = it.get("url", "").rstrip("/")
            if u and u not in seen_urls:
                seen_urls.add(u)
                results.append(it)

    async with httpx.AsyncClient(follow_redirects=True) as client:
        if source in ("Todos", "Cifra Club"):
            cc = await search_cifraclub_solr(client, q)
            if not cc:
                cc = await search_duckduckgo(client, q, "cifraclub.com.br", "Cifra Club")
            add_unique(cc)

        if source in ("Todos", "E-Chords") and (source == "E-Chords" or len(results) < 12):
            ec = await search_duckduckgo(client, q, "e-chords.com", "E-Chords")
            add_unique(ec)

        if source in ("Todos", "Ultimate Guitar") and (source == "Ultimate Guitar" or len(results) < 12):
            ug = await search_duckduckgo(client, q, "tabs.ultimate-guitar.com", "Ultimate Guitar")
            add_unique(ug)

        if source in ("Todos", "Letras.mus.br") and (source == "Letras.mus.br" or len(results) < 12):
            lt = await search_duckduckgo(client, q, "letras.mus.br", "Letras.mus.br")
            add_unique(lt)

    return JSONResponse({"results": results[:20]})


# ---- CHORD EXTRACTION ----
def extract_cifraclub(soup: BeautifulSoup):
    title_el = soup.select_one("h1.t1") or soup.select_one("h1")
    artist_el = soup.select_one("h2.t3 a") or soup.select_one("h2.t3")
    key_el = soup.select_one("#cifra_tom a") or soup.select_one("#cifra_tom")
    pre = soup.select_one(".cifra_cnt pre") or soup.select_one("pre")

    title = title_el.get_text(strip=True) if title_el else ""
    artist = artist_el.get_text(strip=True) if artist_el else ""
    key = key_el.get_text(strip=True) if key_el else ""
    key = re.sub(r"^Tom:\s*", "", key, flags=re.IGNORECASE).strip()
    content = pre.get_text() if pre else ""
    return title, artist, key, content


def extract_ultimate_guitar(soup: BeautifulSoup):
    store = soup.select_one("div.js-store")
    if not store or not store.get("data-content"):
        return "", "", "", ""
    try:
        data = json.loads(html_lib.unescape(store["data-content"]))
        page_data = data.get("store", {}).get("page", {}).get("data", {})
        tab = page_data.get("tab", {})
        wiki = page_data.get("tab_view", {}).get("wiki_tab", {})
        title = tab.get("song_name", "")
        artist = tab.get("artist_name", "")
        key = tab.get("tonality_name", "")
        raw = wiki.get("content", "")
        content = re.sub(r"\[/?(ch|tab)\]", "", raw).replace("\r\n", "\n")
        return title, artist, key, content
    except Exception:
        return "", "", "", ""


def extract_echords(soup: BeautifulSoup):
    title_el = soup.select_one("h1")
    artist_el = soup.select_one("h2 a") or soup.select_one("h2")
    pre = soup.select_one("pre#core") or soup.select_one("pre")
    title = title_el.get_text(strip=True) if title_el else ""
    artist = artist_el.get_text(strip=True) if artist_el else ""
    content = pre.get_text() if pre else ""
    return title, artist, "", content


def extract_generic(soup: BeautifulSoup):
    title_el = soup.select_one("h1") or soup.select_one("title")
    title = title_el.get_text(strip=True) if title_el else "Cifra Importada"
    pres = soup.find_all("pre")
    content = ""
    if pres:
        best = max(pres, key=lambda p: len(p.get_text()))
        content = best.get_text()
    else:
        lyric = soup.select_one(".lyric-original") or soup.select_one("article")
        if lyric:
            content = lyric.get_text("\n")
    return title, "", "", content


@app.get("/api/cifra")
async def api_cifra(url: str = Query(..., min_length=10)):
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise HTTPException(status_code=400, detail="URL inválida.")
    host = (parsed.netloc or "").lower()
    if not any(host == d or host.endswith("." + d) for d in ALLOWED_DOMAINS):
        raise HTTPException(
            status_code=400,
            detail="Domínio não suportado. Use Cifra Club, Ultimate Guitar, E-Chords ou Letras.mus.br.",
        )

    try:
        async with httpx.AsyncClient(follow_redirects=True) as client:
            resp = await client.get(url, headers=HEADERS, timeout=15.0)
            if resp.status_code != 200:
                raise HTTPException(
                    status_code=502,
                    detail=f"O site retornou status {resp.status_code}.",
                )
            html_text = resp.text
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Erro ao acessar a página: {e}")

    soup = BeautifulSoup(html_text, "html.parser")
    if "cifraclub.com.br" in host:
        title, artist, key, content = extract_cifraclub(soup)
        source = "Cifra Club"
    elif "ultimate-guitar.com" in host:
        title, artist, key, content = extract_ultimate_guitar(soup)
        source = "Ultimate Guitar"
    elif "e-chords.com" in host:
        title, artist, key, content = extract_echords(soup)
        source = "E-Chords"
    else:
        title, artist, key, content = extract_generic(soup)
        source = "Letras.mus.br" if "letras.mus.br" in host else host

    if not content or not content.strip():
        raise HTTPException(
            status_code=404,
            detail="Não foi possível extrair o texto da cifra nesta página.",
        )

    # Normalize line endings without altering horizontal spacing
    content = content.replace("\r\n", "\n").replace("\r", "\n").strip("\n")

    return JSONResponse({
        "title": title or "Cifra Online",
        "artist": artist or source,
        "key": key or "",
        "source": source,
        "url": url,
        "content": content,
    })
