import os
import re
import json
import asyncio
import unicodedata
import html as html_lib
from contextlib import asynccontextmanager
from urllib.parse import quote_plus, urlparse
from fastapi import FastAPI, Query, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
import httpx
from bs4 import BeautifulSoup

try:
    from curl_cffi.requests import AsyncSession as CurlAsyncSession
    HAS_CURL_CFFI = True
except Exception:
    HAS_CURL_CFFI = False

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
    "Cache-Control": "no-cache",
    "Upgrade-Insecure-Requests": "1",
}

ALLOWED_DOMAINS = (
    "cifraclub.com.br",
    "m.cifraclub.com.br",
    "cifras.com.br",
    "www.cifras.com.br",
    "e-chords.com",
    "www.e-chords.com",
    "tabs.ultimate-guitar.com",
    "ultimate-guitar.com",
    "www.letras.mus.br",
    "letras.mus.br",
)


# ---- AUTO-PING BACKGROUND TASK ----
async def auto_ping_loop():
    raw_url = (os.getenv("PING_URL") or os.getenv("RENDER_EXTERNAL_URL") or "").strip().rstrip("/")
    if not raw_url:
        return
    target = raw_url if raw_url.endswith("/api/health") else f"{raw_url}/api/health"
    try:
        interval = max(60, int(os.getenv("PING_INTERVAL", "600")))
    except ValueError:
        interval = 600

    await asyncio.sleep(30)
    async with httpx.AsyncClient(timeout=10.0) as client:
        while True:
            try:
                await client.get(target)
            except Exception:
                pass
            await asyncio.sleep(interval)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(auto_ping_loop())
    yield
    task.cancel()


app = FastAPI(title="CifraMaster API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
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
    return {
        "status": "ok",
        "auto_ping": bool(os.getenv("PING_URL") or os.getenv("RENDER_EXTERNAL_URL")),
        "curl_cffi": HAS_CURL_CFFI,
    }


# ---- SLUG & TEXT HELPERS ----
def slugify(text: str) -> str:
    text = re.sub(r"\s*[\(\[].*?[\)\]]", "", text or "")
    text = re.sub(
        r"\s*-\s*(ao vivo|acustico|acústico|remaster.*|feat\..*|part\..*)$",
        "",
        text,
        flags=re.IGNORECASE,
    )
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    text = text.lower().replace("&", "e")
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text


# ---- SEARCH PROVIDERS ----
async def search_cifraclub_solr(client: httpx.AsyncClient, q: str):
    results = []
    url = f"https://solr.sscdn.co/cc/h2/?q={quote_plus(q)}"
    headers = {
        **HEADERS,
        "Referer": "https://www.cifraclub.com.br/",
        "Origin": "https://www.cifraclub.com.br",
        "Accept": "application/json, text/javascript, */*; q=0.01",
    }
    try:
        resp = await client.get(url, headers=headers, timeout=10.0)
        if resp.status_code != 200:
            return results, f"solr_http_{resp.status_code}"
        raw = resp.text.strip()
        if not raw.startswith("{"):
            m = re.search(r"(\{.*\})", raw, re.DOTALL)
            if m:
                raw = m.group(1)
        data = json.loads(raw)
        docs = data.get("response", {}).get("docs", [])
        for d in docs:
            dns = (d.get("dns") or "").strip("/")
            slug = (d.get("url") or "").strip("/")
            title = (d.get("txt") or "").strip()
            artist = (d.get("art") or "").strip()
            if dns and slug and title:
                results.append({
                    "title": title,
                    "artist": artist or dns.replace("-", " ").title(),
                    "source": "Cifra Club",
                    "url": f"https://www.cifraclub.com.br/{dns}/{slug}/",
                    "alt_url": f"https://www.cifras.com.br/cifra/{dns}/{slug}",
                })
                if len(results) >= 15:
                    break
        return results, f"solr_ok_{len(results)}"
    except Exception as e:
        return results, f"solr_err_{type(e).__name__}"


async def search_deezer_catalog(client: httpx.AsyncClient, q: str):
    results = []
    url = f"https://api.deezer.com/search?q={quote_plus(q)}&limit=12"
    try:
        resp = await client.get(url, headers=HEADERS, timeout=10.0)
        if resp.status_code != 200:
            return results, f"deezer_http_{resp.status_code}"
        data = resp.json()
        seen = set()
        for item in data.get("data", []):
            title = (item.get("title_short") or item.get("title") or "").strip()
            artist = (item.get("artist", {}).get("name") or "").strip()
            if not title or not artist:
                continue
            a_slug = slugify(artist)
            t_slug = slugify(title)
            if not a_slug or not t_slug or (a_slug, t_slug) in seen:
                continue
            seen.add((a_slug, t_slug))
            results.append({
                "title": title,
                "artist": artist,
                "source": "Cifra Club",
                "url": f"https://www.cifraclub.com.br/{a_slug}/{t_slug}/",
                "alt_url": f"https://www.cifras.com.br/cifra/{a_slug}/{t_slug}",
            })
        return results, f"deezer_ok_{len(results)}"
    except Exception as e:
        return results, f"deezer_err_{type(e).__name__}"


async def search_itunes_catalog(client: httpx.AsyncClient, q: str):
    results = []
    url = f"https://itunes.apple.com/search?term={quote_plus(q)}&entity=song&country=BR&limit=12"
    try:
        resp = await client.get(url, headers=HEADERS, timeout=10.0)
        if resp.status_code != 200:
            return results, f"itunes_http_{resp.status_code}"
        data = resp.json()
        seen = set()
        for item in data.get("results", []):
            title = (item.get("trackName") or "").strip()
            artist = (item.get("artistName") or "").strip()
            if not title or not artist:
                continue
            a_slug = slugify(artist)
            t_slug = slugify(title)
            if not a_slug or not t_slug or (a_slug, t_slug) in seen:
                continue
            seen.add((a_slug, t_slug))
            results.append({
                "title": title,
                "artist": artist,
                "source": "Cifra Club",
                "url": f"https://www.cifraclub.com.br/{a_slug}/{t_slug}/",
                "alt_url": f"https://www.cifras.com.br/cifra/{a_slug}/{t_slug}",
            })
        return results, f"itunes_ok_{len(results)}"
    except Exception as e:
        return results, f"itunes_err_{type(e).__name__}"


@app.get("/api/search")
async def api_search(
    q: str = Query(..., min_length=1),
    source: str = Query("Todos"),
):
    q = q.strip()
    results = []
    seen_urls = set()
    diag = []

    def add_unique(items):
        for it in items:
            u = it.get("url", "").rstrip("/")
            if u and u not in seen_urls:
                seen_urls.add(u)
                results.append(it)

    async with httpx.AsyncClient(follow_redirects=True) as client:
        cc_res, cc_diag = await search_cifraclub_solr(client, q)
        diag.append(cc_diag)
        add_unique(cc_res)

        if len(results) < 5:
            dz_res, dz_diag = await search_deezer_catalog(client, q)
            diag.append(dz_diag)
            add_unique(dz_res)

        if len(results) < 5:
            it_res, it_diag = await search_itunes_catalog(client, q)
            diag.append(it_diag)
            add_unique(it_res)

        if source == "Cifras.com.br":
            for r in results:
                if r.get("alt_url"):
                    r["url"], r["alt_url"] = r["alt_url"], r["url"]
                    r["source"] = "Cifras.com.br"

    return JSONResponse({"results": results[:20], "diag": diag})


# ---- CHORD EXTRACTION ----
def extract_cifraclub_versions(soup: BeautifulSoup, current_url: str):
    parsed = urlparse(current_url)
    path_parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(path_parts) < 2:
        return []
    artist_slug, song_slug = path_parts[0], path_parts[1]
    base_path = f"/{artist_slug}/{song_slug}/"
    base_full = f"https://www.cifraclub.com.br{base_path}"
    norm_current = current_url.split("?")[0].split("#")[0].rstrip("/")

    versions = []
    seen = set()

    def add_ver(label: str, url: str):
        clean_url = url.split("?")[0].split("#")[0]
        if clean_url.startswith("/"):
            clean_url = "https://www.cifraclub.com.br" + clean_url
        key = clean_url.rstrip("/")
        if key in seen:
            return
        seen.add(key)
        label = re.sub(r"\s+", " ", (label or "")).strip()
        if not label or len(label) > 40:
            if "simplificada" in key:
                label = "Simplificada"
            elif key == base_full.rstrip("/"):
                label = "Principal"
            else:
                tail = key.rsplit("/", 1)[-1].replace(".html", "").replace("-", " ").title()
                label = tail or "Versão"
        versions.append({
            "label": label,
            "url": clean_url,
            "active": key == norm_current or (key + "/imprimir.html" == norm_current),
        })

    # Always include Principal first
    add_ver("Principal", base_full)

    # Scan page links for song versions (Simplificada, Versão 2, Acústica, etc.)
    ignore_tokens = ("imprimir", "letra", "video", "comentario", "baixar", "enviar", "corrigir", "tocar", "afinador", "dicionario")
    for a in soup.find_all("a", href=True):
        href = a.get("href", "").strip()
        if not href or href.startswith("#") or href.startswith("javascript"):
            continue
        full_href = href if href.startswith("http") else ("https://www.cifraclub.com.br" + href if href.startswith("/") else "")
        if not full_href or base_path not in full_href:
            continue
        tail = full_href.split(base_path, 1)[1].split("?")[0].split("#")[0].strip("/")
        if not tail:
            continue
        low = tail.lower()
        if any(tok in low for tok in ignore_tokens):
            continue
        if "simplificada" in low or low.endswith(".html") or re.search(r"(versao|v\d|acustic|eletric|violao|guitarra|ukulele|teclado|baixo)", low):
            txt = a.get_text(" ", strip=True)
            add_ver(txt, full_href)

    # Ensure Simplificada is available as an option
    add_ver("Simplificada", base_full + "simplificada.html")

    # If none matched active (e.g. imprimir.html), mark Principal active
    if versions and not any(v["active"] for v in versions):
        versions[0]["active"] = True
    return versions[:10]


def extract_cifraclub(soup: BeautifulSoup, current_url: str = ""):
    title_el = soup.select_one("h1.t1") or soup.select_one("h1")
    artist_el = soup.select_one("h2.t3 a") or soup.select_one("h2.t3") or soup.select_one("h2")
    key_el = soup.select_one("#cifra_tom a") or soup.select_one("#cifra_tom")
    pre = soup.select_one(".cifra_cnt pre") or soup.select_one("pre")

    title = title_el.get_text(strip=True) if title_el else ""
    artist = artist_el.get_text(strip=True) if artist_el else ""
    key = key_el.get_text(strip=True) if key_el else ""
    key = re.sub(r"^Tom:\s*", "", key, flags=re.IGNORECASE).strip()
    content = pre.get_text() if pre else ""
    versions = extract_cifraclub_versions(soup, current_url) if current_url else []
    return title, artist, key, content, versions


def extract_cifras_com_br(soup: BeautifulSoup):
    title_el = soup.select_one("h1")
    artist_el = soup.select_one("h2 a") or soup.select_one("h2")
    pre = soup.select_one("pre#cifra") or soup.select_one("pre.cifra") or soup.select_one("pre")
    title = title_el.get_text(strip=True) if title_el else ""
    artist = artist_el.get_text(strip=True) if artist_el else ""
    content = pre.get_text() if pre else ""
    return title, artist, "", content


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


async def fetch_html(url: str):
    """Fetch HTML using curl_cffi Chrome TLS impersonation to bypass HTTP 403 WAF."""
    if HAS_CURL_CFFI:
        async with CurlAsyncSession(impersonate="chrome124") as session:
            resp = await session.get(
                url,
                headers={"Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7"},
                timeout=15.0,
                allow_redirects=True,
            )
            return resp.status_code, resp.text
    async with httpx.AsyncClient(follow_redirects=True) as client:
        resp = await client.get(url, headers=HEADERS, timeout=15.0)
        return resp.status_code, resp.text


async def fetch_and_parse_url(url: str):
    parsed = urlparse(url)
    host = (parsed.netloc or "").lower()
    status_code, html_text = await fetch_html(url)
    if status_code != 200:
        return None, f"HTTP {status_code} em {host}"

    soup = BeautifulSoup(html_text, "html.parser")
    versions = []
    if "cifraclub.com.br" in host:
        title, artist, key, content, versions = extract_cifraclub(soup, url)
        source = "Cifra Club"
    elif "cifras.com.br" in host:
        title, artist, key, content = extract_cifras_com_br(soup)
        source = "Cifras.com.br"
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
        return None, f"Sem cifra extraível em {host}"

    content = content.replace("\r\n", "\n").replace("\r", "\n").strip("\n")
    return {
        "title": title or "Cifra Online",
        "artist": artist or source,
        "key": key or "",
        "source": source,
        "url": url,
        "content": content,
        "versions": versions,
    }, None


@app.get("/api/cifra")
async def api_cifra(
    url: str = Query(..., min_length=10),
    alt_url: str = Query("", description="URL alternativa caso a principal falhe"),
):
    urls_to_try = [url]
    # Also try Cifra Club print page if it's a Cifra Club URL
    if "cifraclub.com.br" in url and not url.rstrip("/").endswith(".html"):
        urls_to_try.append(url.rstrip("/") + "/imprimir.html")
    if alt_url:
        urls_to_try.append(alt_url)

    for u in urls_to_try:
        parsed = urlparse(u)
        if parsed.scheme not in ("http", "https"):
            raise HTTPException(status_code=400, detail="URL inválida.")
        host = (parsed.netloc or "").lower()
        if not any(host == d or host.endswith("." + d) for d in ALLOWED_DOMAINS):
            raise HTTPException(
                status_code=400,
                detail="Domínio não suportado. Use Cifra Club, Cifras.com.br, Ultimate Guitar, E-Chords ou Letras.mus.br.",
            )

    errors = []
    for u in urls_to_try:
        try:
            data, err = await fetch_and_parse_url(u)
            if data:
                return JSONResponse(data)
            if err:
                errors.append(err)
        except Exception as e:
            errors.append(f"{type(e).__name__}: {e}")

    raise HTTPException(
        status_code=502,
        detail="Não foi possível baixar a cifra (" + " | ".join(errors) + ").",
    )
