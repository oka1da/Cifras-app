import os
import re
import json
import base64
import asyncio
import unicodedata
import html as html_lib
from contextlib import asynccontextmanager
from urllib.parse import quote_plus, quote, urlparse
from fastapi import FastAPI, Query, HTTPException, Body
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
    "Referer": "https://www.google.com/",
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
    "www.ultimate-guitar.com",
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

@app.get("/repertorio.json")
async def serve_repertorio():
    rep_path = os.path.join(BASE_DIR, "repertorio.json")
    if not os.path.isfile(rep_path):
        raise HTTPException(status_code=404, detail="repertorio.json não encontrado.")
    return FileResponse(rep_path, media_type="application/json")


def _github_config():
    token = (os.getenv("GITHUB_TOKEN") or "").strip()
    repo = (os.getenv("GITHUB_REPO") or "").strip().strip("/")
    path = (os.getenv("GITHUB_FILE_PATH") or "repertorio.json").strip().lstrip("/")
    branch = (os.getenv("GITHUB_BRANCH") or "").strip()
    return token, repo, path, branch


@app.get("/api/github/status")
async def github_status():
    token, repo, path, branch = _github_config()
    return {
        "configured": bool(token and repo),
        "repo": repo if repo else None,
        "path": path,
        "branch": branch or "default",
    }


@app.get("/api/github/load")
async def github_load():
    token, repo, path, branch = _github_config()
    if not token or not repo:
        raise HTTPException(status_code=400, detail="GITHUB_TOKEN ou GITHUB_REPO não configurado no Render.")
    api_url = f"https://api.github.com/repos/{repo}/contents/{path}"
    params = {"ref": branch} if branch else {}
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "CifraMaster-App",
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.get(api_url, headers=headers, params=params)
        if resp.status_code != 200:
            raise HTTPException(status_code=resp.status_code, detail=f"Erro GitHub ({resp.status_code}): {resp.text[:200]}")
        payload = resp.json()
        raw_b64 = payload.get("content", "")
        decoded = base64.b64decode(raw_b64).decode("utf-8")
        data = json.loads(decoded)
        try:
            with open(os.path.join(BASE_DIR, "repertorio.json"), "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
        except Exception:
            pass
        return JSONResponse(data)


@app.post("/api/github/save")
async def github_save(body: dict = Body(...)):
    token, repo, path, branch = _github_config()
    if not token or not repo:
        return JSONResponse({"saved": False, "reason": "not_configured"}, status_code=200)

    songs = body.get("songs")
    playlists = body.get("playlists")
    if not isinstance(songs, list) or not isinstance(playlists, list):
        raise HTTPException(status_code=400, detail="Formato inválido: esperado songs e playlists.")

    clean_data = {"songs": songs, "playlists": playlists}
    serialized = json.dumps(clean_data, ensure_ascii=False, indent=2)

    try:
        with open(os.path.join(BASE_DIR, "repertorio.json"), "w", encoding="utf-8") as f:
            f.write(serialized)
    except Exception:
        pass

    api_url = f"https://api.github.com/repos/{repo}/contents/{path}"
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "CifraMaster-App",
    }
    params = {"ref": branch} if branch else {}

    async with httpx.AsyncClient(timeout=15.0) as client:
        sha = None
        get_resp = await client.get(api_url, headers=headers, params=params)
        if get_resp.status_code == 200:
            sha = get_resp.json().get("sha")
        elif get_resp.status_code != 404:
            raise HTTPException(status_code=get_resp.status_code, detail=f"Erro ao ler SHA no GitHub: {get_resp.text[:200]}")

        put_body = {
            "message": "chore: atualizar repertorio.json via CifraMaster",
            "content": base64.b64encode(serialized.encode("utf-8")).decode("ascii"),
        }
        if sha:
            put_body["sha"] = sha
        if branch:
            put_body["branch"] = branch

        put_resp = await client.put(api_url, headers=headers, json=put_body)
        if put_resp.status_code not in (200, 201):
            raise HTTPException(status_code=put_resp.status_code, detail=f"Erro ao salvar no GitHub: {put_resp.text[:200]}")

    return {"saved": True, "path": path}

@app.get("/.well-known/assetlinks.json")
async def serve_assetlinks():
    al_path = os.path.join(BASE_DIR, ".well-known", "assetlinks.json")
    if not os.path.isfile(al_path):
        al_path = os.path.join(BASE_DIR, "assetlinks.json")
    if not os.path.isfile(al_path):
        raise HTTPException(status_code=404, detail="assetlinks.json não encontrado.")
    return FileResponse(al_path, media_type="application/json")

@app.get("/launchericon-192x192.png")
async def serve_icon_192():
    icon_path = os.path.join(BASE_DIR, "launchericon-192x192.png")
    if not os.path.isfile(icon_path):
        raise HTTPException(status_code=404, detail="Ícone 192x192 não encontrado.")
    return FileResponse(icon_path, media_type="image/png")


@app.get("/launchericon-512x512.png")
async def serve_icon_512():
    icon_path = os.path.join(BASE_DIR, "launchericon-512x512.png")
    if not os.path.isfile(icon_path):
        raise HTTPException(status_code=404, detail="Ícone 512x512 não encontrado.")
    return FileResponse(icon_path, media_type="image/png")


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "auto_ping": bool(os.getenv("PING_URL") or os.getenv("RENDER_EXTERNAL_URL")),
        "curl_cffi": HAS_CURL_CFFI,
    }


# ---- SLUG & NETWORK HELPERS ----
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


async def fetch_html(url: str):
    """Fetch HTML using multiple browser TLS profiles to bypass HTTP 403 WAF."""
    if HAS_CURL_CFFI:
        profiles = ("chrome124", "safari17_0", "chrome120")
        last_status, last_text = 0, ""
        for prof in profiles:
            try:
                async with CurlAsyncSession(impersonate=prof) as session:
                    resp = await session.get(
                        url,
                        headers={
                            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                            "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
                            "Referer": "https://www.google.com/",
                        },
                        timeout=12.0,
                        allow_redirects=True,
                    )
                    last_status, last_text = resp.status_code, resp.text
                    if resp.status_code == 200 and resp.text:
                        return resp.status_code, resp.text
                    if resp.status_code not in (403, 429, 503):
                        return resp.status_code, resp.text
            except Exception:
                continue
        if last_status:
            return last_status, last_text

    async with httpx.AsyncClient(follow_redirects=True) as client:
        resp = await client.get(url, headers=HEADERS, timeout=12.0)
        return resp.status_code, resp.text


# ---- SEARCH PROVIDERS ----
async def search_cifraclub_solr(client: httpx.AsyncClient, q: str):
    results = []
    url = f"https://solr.sscdn.co/cc/h2/?q={quote_plus(q)}&rows=25"
    headers = {
        **HEADERS,
        "Referer": "https://www.cifraclub.com.br/",
        "Origin": "https://www.cifraclub.com.br",
        "Accept": "application/json, text/javascript, */*; q=0.01",
    }
    try:
        resp = await client.get(url, headers=headers, timeout=8.0)
        if resp.status_code != 200:
            return results, f"cc_http_{resp.status_code}"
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
                if len(results) >= 25:
                    break
        return results, f"cc_ok_{len(results)}"
    except Exception as e:
        return results, f"cc_err_{type(e).__name__}"


async def search_ultimate_guitar(q: str):
    results = []
    url = f"https://www.ultimate-guitar.com/search.php?search_type=title&value={quote_plus(q)}"
    try:
        status, text = await fetch_html(url)
        if status != 200:
            return results, f"ug_http_{status}"
        soup = BeautifulSoup(text, "html.parser")
        store = soup.select_one("div.js-store")
        if not store or not store.get("data-content"):
            return results, "ug_no_store"
        data = json.loads(html_lib.unescape(store["data-content"]))
        items = data.get("store", {}).get("page", {}).get("data", {}).get("results", [])
        seen = set()
        for it in items:
            if not isinstance(it, dict):
                continue
            tab_type = str(it.get("type", "")).lower()
            if tab_type and tab_type not in ("chords", "ukulele", "tab"):
                continue
            tab_url = it.get("tab_url") or ""
            title = (it.get("song_name") or "").strip()
            artist = (it.get("artist_name") or "").strip()
            if not tab_url or not title or tab_url in seen:
                continue
            seen.add(tab_url)
            results.append({
                "title": title,
                "artist": artist or "Ultimate Guitar",
                "source": "Ultimate Guitar",
                "url": tab_url,
            })
            if len(results) >= 50:
                break
        return results, f"ug_ok_{len(results)}"
    except Exception as e:
        return results, f"ug_err_{type(e).__name__}"


async def search_echords(q: str):
    results = []
    url = f"https://www.e-chords.com/search-all/{quote(q)}"
    try:
        status, text = await fetch_html(url)
        if status != 200:
            return results, f"ec_http_{status}"
        soup = BeautifulSoup(text, "html.parser")
        seen = set()
        for a in soup.select("a[href*='/chords/']"):
            href = (a.get("href") or "").strip()
            if not href:
                continue
            if href.startswith("/"):
                href = "https://www.e-chords.com" + href
            if "/chords/" not in href or href in seen:
                continue
            title = a.get_text(" ", strip=True)
            if not title or len(title) < 2:
                continue
            seen.add(href)
            # Extract artist from URL /chords/artist/song
            parts = [p for p in urlparse(href).path.strip("/").split("/") if p]
            artist = parts[1].replace("-", " ").title() if len(parts) >= 3 else "E-Chords"
            results.append({
                "title": title,
                "artist": artist,
                "source": "E-Chords",
                "url": href,
            })
            if len(results) >= 50:
                break
        return results, f"ec_ok_{len(results)}"
    except Exception as e:
        return results, f"ec_err_{type(e).__name__}"


async def search_letras_solr(client: httpx.AsyncClient, q: str):
    results = []
    url = f"https://solr.sscdn.co/letras/m1/?q={quote_plus(q)}"
    headers = {
        **HEADERS,
        "Referer": "https://www.letras.mus.br/",
        "Origin": "https://www.letras.mus.br",
    }
    try:
        resp = await client.get(url, headers=headers, timeout=8.0)
        if resp.status_code != 200:
            return results, f"lt_http_{resp.status_code}"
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
                    "source": "Letras.mus.br",
                    "url": f"https://www.letras.mus.br/{dns}/{slug}/",
                })
                if len(results) >= 25:
                    break
        return results, f"lt_ok_{len(results)}"
    except Exception as e:
        return results, f"lt_err_{type(e).__name__}"


def _make_deezer_song_item(title: str, artist: str, target_source: str):
    a_slug = slugify(artist)
    t_slug = slugify(title)
    if not a_slug or not t_slug:
        return None, None
    if target_source == "Cifras.com.br":
        return (a_slug, t_slug), {
            "title": title,
            "artist": artist,
            "source": "Cifras.com.br",
            "url": f"https://www.cifras.com.br/cifra/{a_slug}/{t_slug}",
            "alt_url": f"https://www.cifraclub.com.br/{a_slug}/{t_slug}/",
        }
    return (a_slug, t_slug), {
        "title": title,
        "artist": artist,
        "source": "Cifra Club",
        "url": f"https://www.cifraclub.com.br/{a_slug}/{t_slug}/",
        "alt_url": f"https://www.cifras.com.br/cifra/{a_slug}/{t_slug}",
    }


async def search_deezer_artist_top(client: httpx.AsyncClient, q: str, target_source: str = "Cifra Club"):
    """If query matches an artist/band, returns their top 25 most popular songs ordered by ranking."""
    results = []
    q_slug = slugify(q)
    if not q_slug:
        return results, "dz_art_skip"
    try:
        art_resp = await client.get(
            f"https://api.deezer.com/search/artist?q={quote_plus(q)}&limit=3",
            headers=HEADERS,
            timeout=8.0,
        )
        if art_resp.status_code != 200:
            return results, f"dz_art_http_{art_resp.status_code}"
        artists = art_resp.json().get("data", [])
        matched = None
        for art in artists:
            name = (art.get("name") or "").strip()
            a_slug = slugify(name)
            if a_slug == q_slug or q_slug in a_slug or a_slug in q_slug:
                matched = art
                break
        if not matched:
            return results, "dz_art_nomatch"

        artist_id = matched.get("id")
        artist_name = (matched.get("name") or "").strip()
        top_resp = await client.get(
            f"https://api.deezer.com/artist/{artist_id}/top?limit=50",
            headers=HEADERS,
            timeout=8.0,
        )
        if top_resp.status_code != 200:
            return results, f"dz_top_http_{top_resp.status_code}"
        seen = set()
        for item in top_resp.json().get("data", []):
            title = (item.get("title_short") or item.get("title") or "").strip()
            art_n = (item.get("artist", {}).get("name") or artist_name).strip()
            if not title or not art_n:
                continue
            key, obj = _make_deezer_song_item(title, art_n, target_source)
            if not key or key in seen:
                continue
            seen.add(key)
            results.append(obj)
            if len(results) >= 50:
                break
        return results, f"dz_top_ok_{len(results)}"
    except Exception as e:
        return results, f"dz_top_err_{type(e).__name__}"


async def search_deezer_catalog(client: httpx.AsyncClient, q: str, target_source: str = "Cifras.com.br"):
    results = []
    url = f"https://api.deezer.com/search?q={quote_plus(q)}&limit=50&order=RANKING"
    try:
        resp = await client.get(url, headers=HEADERS, timeout=8.0)
        if resp.status_code != 200:
            return results, f"dz_http_{resp.status_code}"
        data = resp.json()
        seen = set()
        for item in data.get("data", []):
            title = (item.get("title_short") or item.get("title") or "").strip()
            artist = (item.get("artist", {}).get("name") or "").strip()
            if not title or not artist:
                continue
            key, obj = _make_deezer_song_item(title, artist, target_source)
            if not key or key in seen:
                continue
            seen.add(key)
            results.append(obj)
            if len(results) >= 50:
                break
        return results, f"dz_ok_{len(results)}"
    except Exception as e:
        return results, f"dz_err_{type(e).__name__}"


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
        if source == "Cifra Club":
            (top_res, top_diag), (cc_res, cc_diag) = await asyncio.gather(
                search_deezer_artist_top(client, q, "Cifra Club"),
                search_cifraclub_solr(client, q),
            )
            diag.extend([top_diag, cc_diag])
            if top_res:
                add_unique(top_res)
                add_unique(cc_res)
            else:
                add_unique(cc_res)
            if len(results) < 50:
                dz_res, dz_diag = await search_deezer_catalog(client, q, "Cifra Club")
                diag.append(dz_diag)
                add_unique(dz_res)

        elif source == "Ultimate Guitar":
            ug_res, ug_diag = await search_ultimate_guitar(q)
            diag.append(ug_diag)
            add_unique(ug_res)

        elif source == "E-Chords":
            ec_res, ec_diag = await search_echords(q)
            diag.append(ec_diag)
            add_unique(ec_res)

        elif source == "Letras.mus.br":
            lt_res, lt_diag = await search_letras_solr(client, q)
            diag.append(lt_diag)
            add_unique(lt_res)

        elif source == "Cifras.com.br":
            top_res, top_diag = await search_deezer_artist_top(client, q, "Cifras.com.br")
            diag.append(top_diag)
            add_unique(top_res)
            if len(results) < 50:
                dz_res, dz_diag = await search_deezer_catalog(client, q, "Cifras.com.br")
                diag.append(dz_diag)
                add_unique(dz_res)

        else:  # "Todos" -> artist top 25 + Cifra Club + Ultimate Guitar + E-Chords in parallel
            (top_res, top_diag), (cc_res, cc_diag), (ug_res, ug_diag), (ec_res, ec_diag) = await asyncio.gather(
                search_deezer_artist_top(client, q, "Cifra Club"),
                search_cifraclub_solr(client, q),
                search_ultimate_guitar(q),
                search_echords(q),
            )
            diag.extend([top_diag, cc_diag, ug_diag, ec_diag])
            if top_res:
                add_unique(top_res[:50])
                add_unique(cc_res)
                add_unique(ug_res[:15])
                add_unique(ec_res[:15])
            else:
                add_unique(cc_res[:30])
                add_unique(ug_res[:15])
                add_unique(ec_res[:15])
                if len(results) < 50:
                    dz_res, dz_diag = await search_deezer_catalog(client, q, "Cifra Club")
                    diag.append(dz_diag)
                    add_unique(dz_res)

    return JSONResponse({"results": results[:50], "diag": diag})


# ---- CHORD EXTRACTION ----
def extract_cifraclub_versions(soup: BeautifulSoup, current_url: str):
    parsed = urlparse(current_url)
    path_parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(path_parts) < 2:
        return []
    artist_slug, song_slug = path_parts[0], path_parts[1]
    base_path = f"/{artist_slug}/{song_slug}/"
    base_full = f"https://www.cifraclub.com.br{base_path}"
    norm_current = current_url.split("?")[0].split("#")[0].rstrip("/").replace("://m.cifraclub.com.br", "://www.cifraclub.com.br")

    versions = []
    seen = set()

    def add_ver(label: str, url: str):
        clean_url = url.split("?")[0].split("#")[0]
        if clean_url.startswith("/"):
            clean_url = "https://www.cifraclub.com.br" + clean_url
        clean_url = clean_url.replace("://m.cifraclub.com.br", "://www.cifraclub.com.br")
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

    add_ver("Principal", base_full)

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

    add_ver("Simplificada", base_full + "simplificada.html")

    if versions and not any(v["active"] for v in versions):
        versions[0]["active"] = True
    return versions[:10]


def _clean_text(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "")).strip()


def extract_cifraclub(soup: BeautifulSoup, current_url: str = ""):
    title_el = soup.select_one("h1.t1") or soup.select_one("h1")
    artist_el = (
        soup.select_one("h2.t3 a")
        or soup.select_one("h2.t3")
        or soup.select_one(".t3 a")
        or soup.select_one("[itemprop='byArtist']")
    )
    key_el = soup.select_one("#cifra_tom a") or soup.select_one("#cifra_tom")
    pre = soup.select_one(".cifra_cnt pre") or soup.select_one("pre")

    title = _clean_text(title_el.get_text(" ", strip=True)) if title_el else ""
    artist = _clean_text(artist_el.get_text(" ", strip=True)) if artist_el else ""

    # Ignore generic accessibility/menu headings
    invalid_artists = {"menu principal", "menu", "navegação", "navegacao", "cifra club", "cifraclub", ""}
    if artist.lower() in invalid_artists:
        artist = ""

    # Fallback: parse <title> or og:title ("Música - Artista - Cifra Club")
    if not artist or not title:
        meta_title = ""
        og = soup.select_one("meta[property='og:title']")
        if og and og.get("content"):
            meta_title = og["content"]
        elif soup.title:
            meta_title = soup.title.get_text(" ", strip=True)
        meta_title = re.sub(r"\s*[-|–]\s*Cifra\s*Club.*$", "", meta_title, flags=re.IGNORECASE).strip()
        meta_title = re.sub(r"\s*\(cifra\).*$", "", meta_title, flags=re.IGNORECASE).strip()
        if " - " in meta_title:
            parts = meta_title.split(" - ")
            if not title and parts[0].strip():
                title = _clean_text(parts[0])
            if not artist and len(parts) >= 2 and parts[-1].strip():
                cand = _clean_text(parts[-1])
                if cand.lower() not in invalid_artists:
                    artist = cand

    # Final fallback for artist: URL slug (e.g. /bruno-e-marrone/vida-vazia/)
    if not artist and current_url:
        parts = [p for p in urlparse(current_url).path.strip("/").split("/") if p]
        if parts:
            artist = parts[0].replace("-", " ").title()

    key = _clean_text(key_el.get_text(" ", strip=True)) if key_el else ""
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
    # Remove caracteres invisíveis (zero-width, soft hyphen) e troca espaços "estranhos" por espaço normal,
    # senão os acordes perdem o alinhamento e a detecção de linhas de acorde falha.
    content = re.sub(r"[\u200b-\u200f\u2060\ufeff\u00ad]", "", content)
    content = re.sub(r"[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]", " ", content)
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
    # For Cifra Club, also try mobile subdomain and print page on 403
    if "www.cifraclub.com.br" in url:
        urls_to_try.append(url.replace("://www.cifraclub.com.br", "://m.cifraclub.com.br", 1))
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
