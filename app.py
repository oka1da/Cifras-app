import os
import re
import time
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

@app.get("/css/{filename}")
async def serve_css(filename: str):
    safe_name = os.path.basename(filename)
    file_path = os.path.join(BASE_DIR, "css", safe_name)
    if not safe_name.endswith(".css") or not os.path.isfile(file_path):
        raise HTTPException(status_code=404, detail="CSS não encontrado.")
    return FileResponse(file_path, media_type="text/css; charset=utf-8")


@app.get("/js/{filename}")
async def serve_js(filename: str):
    safe_name = os.path.basename(filename)
    file_path = os.path.join(BASE_DIR, "js", safe_name)
    if not safe_name.endswith(".js") or not os.path.isfile(file_path):
        raise HTTPException(status_code=404, detail="JS não encontrado.")
    return FileResponse(file_path, media_type="application/javascript; charset=utf-8")

@app.get("/repertorio.json")
async def serve_repertorio():
    rep_path = os.path.join(BASE_DIR, "repertorio.json")
    if not os.path.isfile(rep_path):
        raise HTTPException(status_code=404, detail="repertorio.json não encontrado.")
    return FileResponse(rep_path, media_type="application/json")


@app.get("/api/google/config")
async def google_config():
    client_id = (os.getenv("GOOGLE_CLIENT_ID") or "").strip()
    return {
        "configured": bool(client_id),
        "client_id": client_id,
    }


@app.get("/privacidade")
async def serve_privacidade():
    html_page = """<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Política de Privacidade — Cifras app</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #1e293b; background: #f8fafc; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px; }
    h1 { font-size: 1.6rem; margin-bottom: 8px; }
    h2 { font-size: 1.15rem; margin-top: 22px; margin-bottom: 8px; }
    p, li { font-size: 0.96rem; color: #334155; }
    .muted { color: #64748b; font-size: 0.85rem; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Política de Privacidade</h1>
    <p class="muted">Aplicativo: Cifras app (https://cifras-app2.onrender.com)</p>
    <h2>1. Dados armazenados</h2>
    <p>O Cifras app permite organizar cifras musicais, tons, capotraste e playlists. Os dados podem ser mantidos localmente no seu navegador e sincronizados no seu próprio Google Drive no arquivo <strong>ciframaster-repertorio.json</strong>.</p>
    <h2>2. Uso da conta Google e do Google Drive</h2>
    <p>Quando você conecta sua conta Google, o aplicativo utiliza o escopo restrito <strong>drive.file</strong> para criar, ler e atualizar exclusivamente o arquivo de repertório gerenciado pelo aplicativo no seu Google Drive. Não vendemos, compartilhamos nem enviamos seus dados pessoais ou repertório para terceiros.</p>
    <h2>3. Revogação e contato</h2>
    <p>Você pode desconectar sua conta Google a qualquer momento dentro do aplicativo ou revogar o acesso em <em>myaccount.google.com/permissions</em>. Para dúvidas ou suporte, entre em contato pelo e-mail: <strong>giacomini1991@gmail.com</strong>.</p>
  </div>
</body>
</html>"""
    from fastapi.responses import HTMLResponse
    return HTMLResponse(content=html_page)


@app.get("/termos")
async def serve_termos():
    html_page = """<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Termos de Serviço — Cifras app</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 20px; line-height: 1.6; color: #1e293b; background: #f8fafc; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px; }
    h1 { font-size: 1.6rem; margin-bottom: 8px; }
    h2 { font-size: 1.15rem; margin-top: 22px; margin-bottom: 8px; }
    p, li { font-size: 0.96rem; color: #334155; }
    .muted { color: #64748b; font-size: 0.85rem; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Termos de Serviço</h1>
    <p class="muted">Aplicativo: Cifras app (https://cifras-app2.onrender.com)</p>
    <h2>1. Aceitação</h2>
    <p>Ao utilizar o Cifras app, você concorda em usar a ferramenta de forma lícita e pessoal para organização de cifras, tablaturas e repertórios musicais.</p>
    <h2>2. Responsabilidade pelo conteúdo e backup</h2>
    <p>Você é responsável pelas cifras, importações e playlists criadas ou editadas no aplicativo. Recomenda-se manter cópias de segurança periódicas quando desejar.</p>
    <h2>3. Disponibilidade e suporte</h2>
    <p>O serviço é fornecido conforme disponibilidade da hospedagem e das APIs externas utilizadas para busca/sincronização. Suporte: <strong>giacomini1991@gmail.com</strong>.</p>
  </div>
</body>
</html>"""
    from fastapi.responses import HTMLResponse
    return HTMLResponse(content=html_page)

@app.get("/.well-known/assetlinks.json")
async def serve_assetlinks():
    al_path = os.path.join(BASE_DIR, ".well-known", "assetlinks.json")
    if not os.path.isfile(al_path):
        al_path = os.path.join(BASE_DIR, "assetlinks.json")
    if not os.path.isfile(al_path):
        raise HTTPException(status_code=404, detail="assetlinks.json não encontrado.")
    return FileResponse(al_path, media_type="application/json")

def _serve_png(filename: str):
    icon_path = os.path.join(BASE_DIR, filename)
    if not os.path.isfile(icon_path):
        raise HTTPException(status_code=404, detail=f"{filename} não encontrado.")
    return FileResponse(icon_path, media_type="image/png")


@app.get("/launchericon-192x192.png")
async def serve_icon_192():
    return _serve_png("launchericon-192x192.png")


@app.get("/launchericon-512x512.png")
async def serve_icon_512():
    return _serve_png("launchericon-512x512.png")


@app.get("/icon-maskable-192x192.png")
async def serve_icon_maskable_192():
    return _serve_png("icon-maskable-192x192.png")


@app.get("/icon-maskable-512x512.png")
async def serve_icon_maskable_512():
    return _serve_png("icon-maskable-512x512.png")


@app.get("/apple-touch-icon.png")
async def serve_apple_touch_icon():
    return _serve_png("apple-touch-icon.png")


@app.get("/favicon-32.png")
async def serve_favicon_32():
    return _serve_png("favicon-32.png")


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
            doc_type = str(d.get("t") or "").strip()
            if doc_type == "1":  # artist-only doc, not a song
                continue
            dns = (d.get("dns") or "").strip("/")
            slug = (d.get("url") or "").strip("/")
            title = (d.get("txt") or "").strip()
            artist = (d.get("art") or "").strip()
            if dns and slug and title and "/" not in slug:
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


def _clean_deezer_title_for_slug(title: str) -> str:
    t = re.sub(r"\s*[\(\[].*?[\)\]]", "", title or "")
    t = re.sub(r"\s*[-–]\s*(?:ao vivo|live|ac[uú]stic[oa]|remaster.*|vers[aã]o.*|radio edit|part\.?.*|feat\.?.*)$", "", t, flags=re.IGNORECASE)
    t = re.sub(r"\s+(?:feat\.?|ft\.?|part\.?)\s+.*$", "", t, flags=re.IGNORECASE)
    return t.strip() or (title or "").strip()


def _make_deezer_song_item(title: str, artist: str, target_source: str):
    clean_title = _clean_deezer_title_for_slug(title)
    a_slug = slugify(artist)
    t_slug = slugify(clean_title)
    if not a_slug or not t_slug:
        return None, None
    if target_source == "Cifras.com.br":
        return (a_slug, t_slug), {
            "title": clean_title,
            "artist": artist,
            "source": "Cifras.com.br",
            "url": f"https://www.cifras.com.br/cifra/{a_slug}/{t_slug}",
            "alt_url": f"https://www.cifraclub.com.br/{a_slug}/{t_slug}/",
        }
    return (a_slug, t_slug), {
        "title": clean_title,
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
    seen_pairs = set()
    diag = []

    def add_unique(items, dedupe_pair=False):
        for it in items:
            u = it.get("url", "").rstrip("/")
            pair = (slugify(it.get("title", "")), slugify(it.get("artist", "")))
            if not u or u in seen_urls:
                continue
            if dedupe_pair and pair[0] and pair in seen_pairs:
                continue
            seen_urls.add(u)
            if pair[0]:
                seen_pairs.add(pair)
            results.append(it)

    async with httpx.AsyncClient(follow_redirects=True) as client:
        if source == "Cifra Club":
            (cc_res, cc_diag), (top_res, top_diag) = await asyncio.gather(
                search_cifraclub_solr(client, q),
                search_deezer_artist_top(client, q, "Cifra Club"),
            )
            diag.extend([cc_diag, top_diag])
            add_unique(cc_res)
            add_unique(top_res, dedupe_pair=True)
            if len(results) < 35:
                dz_res, dz_diag = await search_deezer_catalog(client, q, "Cifra Club")
                diag.append(dz_diag)
                add_unique(dz_res, dedupe_pair=True)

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
                add_unique(dz_res, dedupe_pair=True)

        else:  # "Todos" -> Cifra Club real Solr results FIRST, then Deezer/Cifra Club top, then E-Chords
            (cc_res, cc_diag), (top_res, top_diag), (ec_res, ec_diag) = await asyncio.gather(
                search_cifraclub_solr(client, q),
                search_deezer_artist_top(client, q, "Cifra Club"),
                search_echords(q),
            )
            diag.extend([cc_diag, top_diag, ec_diag])
            add_unique(cc_res[:30])
            add_unique(top_res[:25], dedupe_pair=True)
            if len(results) < 25:
                dz_res, dz_diag = await search_deezer_catalog(client, q, "Cifra Club")
                diag.append(dz_diag)
                add_unique(dz_res[:20], dedupe_pair=True)
            add_unique(ec_res[:15], dedupe_pair=True)

    return JSONResponse({"results": results[:50], "diag": diag})


# ---- TOP / POPULAR SONGS & AUTOCOMPLETE SUGGESTIONS ----
_TOP_CACHE = {"ts": 0.0, "results": []}
_TOP_CACHE_TTL = 900.0  # 15 minutes

_CC_NON_SONG_PREFIXES = {
    "mais-acessadas", "estilos", "aulas", "blog", "afinador", "dicionario",
    "app", "enviar-cifra", "musicos", "listas", "busca", "academy", "pro",
    "palco", "letras", "videos", "partituras", "tabs", "contato", "sobre",
    "termos", "privacidade", "ajuda", "entrar", "cadastro", "conta",
    "artistas", "cursos", "videoaulas", "noticias", "forum", "forme-sua-banda",
    "cifra-club-pro", "treino", "treino-rapido", "institucional", "suporte",
    "politica", "assinatura", "planos", "loja", "instrumentos",
}

_CC_NON_SONG_SECOND_SEGMENTS = {
    "mais-acessadas", "mais-tocadas", "artistas", "musicas", "cifras", "letras",
    "albuns", "discografia", "videos", "videoaulas", "aulas", "fotos", "biografia",
    "listas", "estilos", "top", "ver-mais", "ver-todas", "todas", "todos", "ultimas",
    "populares", "cursos", "enviar", "perfil", "playlists", "noticias", "blog",
    "dicionario", "afinador", "simplificada", "imprimir", "letra", "video",
    "partitura", "tablatura", "pro", "academy", "em-alta", "novidades", "lancamentos",
}

_CC_NON_SONG_TITLES = {
    "ver mais", "ver todas", "ver todos", "ver tudo", "saiba mais", "leia mais",
    "mais acessadas", "mais tocadas", "mais musicas", "mais cifras", "mais artistas",
    "carregar mais", "mostrar mais", "opcoes", "todas", "todos", "artistas populares",
    "novas aulas", "assine", "assinar", "entrar", "criar conta", "cifra club",
    "cifra club pro", "academy", "forum", "blog", "cursos", "treino rapido",
    "musicas em alta", "estilos musicais", "enviar cifra", "inicio", "home",
}

_CIFRACLUB_ALL_STYLES = [
    {"name": "Afrobeats", "slug": "afrobeats"},
    {"name": "Alternativo / Indie", "slug": "alternativo"},
    {"name": "Arrocha", "slug": "arrocha"},
    {"name": "Axé", "slug": "axe"},
    {"name": "Bachata", "slug": "bachata"},
    {"name": "Blues", "slug": "blues"},
    {"name": "Bolero", "slug": "bolero"},
    {"name": "Bossa Nova", "slug": "bossa-nova"},
    {"name": "Brega", "slug": "brega"},
    {"name": "Brega-funk", "slug": "brega-funk"},
    {"name": "Cha-Cha", "slug": "cha-cha"},
    {"name": "Clássico", "slug": "classico"},
    {"name": "Corridos", "slug": "corridos"},
    {"name": "Country", "slug": "country"},
    {"name": "Cuarteto", "slug": "cuarteto"},
    {"name": "Cumbia", "slug": "cumbia"},
    {"name": "Dance", "slug": "dance"},
    {"name": "Dancehall", "slug": "dancehall"},
    {"name": "Dembow", "slug": "dembow"},
    {"name": "Disco", "slug": "disco"},
    {"name": "Eletrônica", "slug": "eletronica"},
    {"name": "Emocore", "slug": "emocore"},
    {"name": "Experimental", "slug": "experimental"},
    {"name": "Fado", "slug": "fado"},
    {"name": "Flamenco", "slug": "flamenco"},
    {"name": "Folk", "slug": "folk"},
    {"name": "Forró", "slug": "forro"},
    {"name": "Funk", "slug": "funk"},
    {"name": "Funk Internacional", "slug": "funk-internacional"},
    {"name": "Gospel/Religioso", "slug": "gospelreligioso"},
    {"name": "Grunge", "slug": "grunge"},
    {"name": "Guarânia", "slug": "guarania"},
    {"name": "Gótico", "slug": "gotico"},
    {"name": "Hard Rock", "slug": "hard-rock"},
    {"name": "Hardcore", "slug": "hardcore"},
    {"name": "Heavy Metal", "slug": "heavy-metal"},
    {"name": "Hip Hop/Rap", "slug": "hip-hop-rap"},
    {"name": "House", "slug": "house"},
    {"name": "Hyperpop", "slug": "hyperpop"},
    {"name": "Industrial", "slug": "industrial"},
    {"name": "Infantil", "slug": "infantil"},
    {"name": "Instrumental", "slug": "instrumental"},
    {"name": "J-Pop/J-Rock", "slug": "j-popj-rock"},
    {"name": "Jazz", "slug": "jazz"},
    {"name": "Jovem Guarda", "slug": "jovem-guarda"},
    {"name": "K-Pop", "slug": "k-pop"},
    {"name": "MPB", "slug": "mpb"},
    {"name": "Mambo", "slug": "mambo"},
    {"name": "Marchas/Hinos", "slug": "marchashinos"},
    {"name": "Mariachi", "slug": "mariachi"},
    {"name": "Merengue", "slug": "merengue"},
    {"name": "Metal", "slug": "metal"},
    {"name": "Música andina", "slug": "musica-andina"},
    {"name": "Música de Banda", "slug": "musica-de-banda"},
    {"name": "Nativista", "slug": "nativista"},
    {"name": "New Age", "slug": "new-age"},
    {"name": "New Wave", "slug": "new-wave"},
    {"name": "Pagode", "slug": "pagode"},
    {"name": "Piseiro", "slug": "piseiro"},
    {"name": "Pop", "slug": "pop"},
    {"name": "Pop Rock", "slug": "pop-rock"},
    {"name": "Post-Rock", "slug": "post-rock"},
    {"name": "Power-Pop", "slug": "power-pop"},
    {"name": "Psicodelia", "slug": "psicodelia"},
    {"name": "Punk Rock", "slug": "punk-rock"},
    {"name": "R&B", "slug": "rb"},
    {"name": "Ranchera", "slug": "ranchera"},
    {"name": "Reggae", "slug": "reggae"},
    {"name": "Reggaeton", "slug": "reggaeton"},
    {"name": "Regional", "slug": "regional"},
    {"name": "Rock", "slug": "rock"},
    {"name": "Rock Alternativo", "slug": "rock-alternativo"},
    {"name": "Rock Progressivo", "slug": "rock-progressivo"},
    {"name": "Rock and Roll", "slug": "rock-and-roll"},
    {"name": "Rockabilly", "slug": "rockabilly"},
    {"name": "Romântico", "slug": "romantico"},
    {"name": "Salsa", "slug": "salsa"},
    {"name": "Samba", "slug": "samba"},
    {"name": "Samba Enredo", "slug": "samba-enredo"},
    {"name": "Sertanejo", "slug": "sertanejo"},
    {"name": "Ska", "slug": "ska"},
    {"name": "Soft Rock", "slug": "soft-rock"},
    {"name": "Soul", "slug": "soul"},
    {"name": "Surf Music", "slug": "surf-music"},
    {"name": "Tango", "slug": "tango"},
    {"name": "Tecnopop", "slug": "tecnopop"},
    {"name": "Trap", "slug": "trap"},
    {"name": "Trova", "slug": "trova"},
    {"name": "Vallenato", "slug": "vallenato"},
    {"name": "Velha Guarda", "slug": "velha-guarda"},
    {"name": "World Music", "slug": "world-music"},
    {"name": "Xote", "slug": "xote"},
    {"name": "Zamba", "slug": "zamba"},
    {"name": "Zouk", "slug": "zouk"},
]

_ALL_STYLE_SLUGS = {s["slug"] for s in _CIFRACLUB_ALL_STYLES}


def _norm_ascii_lower(text: str) -> str:
    n = unicodedata.normalize("NFD", (text or "").strip().lower())
    n = "".join(ch for ch in n if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", n).strip()


def _is_valid_cc_song_entry(artist_slug: str, song_slug: str, title: str) -> bool:
    if not artist_slug or not song_slug or not title or len(title) < 2:
        return False
    a_low = artist_slug.lower()
    s_low = song_slug.lower()
    if a_low in _CC_NON_SONG_PREFIXES or a_low in _ALL_STYLE_SLUGS:
        return False
    if s_low in _CC_NON_SONG_SECOND_SEGMENTS or s_low.endswith(".html"):
        return False
    t_norm = _norm_ascii_lower(title)
    if not t_norm or t_norm in _CC_NON_SONG_TITLES:
        return False
    if any(t_norm.startswith(p) for p in ("ver mais", "ver tod", "saiba mais", "como tocar ", "ensinando ", "aula de ", "curso de ")):
        return False
    return True


async def fetch_cifraclub_top():
    """Scrape Cifra Club most-accessed songs list."""
    results = []
    seen = set()
    for target_url in (
        "https://www.cifraclub.com.br/mais-acessadas/",
        "https://m.cifraclub.com.br/mais-acessadas/",
    ):
        try:
            status, html_text = await fetch_html(target_url)
            if status != 200 or not html_text:
                continue
            soup = BeautifulSoup(html_text, "html.parser")
            for noisy in soup.select("header, footer, nav, aside, [class*='course'], [class*='curso'], [class*='banner'], [class*='footer']"):
                noisy.decompose()
            containers = soup.select("ol li a[href], .top-list a[href], .list-links a[href], main a[href], a[href]")
            for a in containers:
                href = (a.get("href") or "").strip()
                if not href or href.startswith("#") or href.startswith("javascript"):
                    continue
                if href.startswith("http"):
                    parsed = urlparse(href)
                    if "cifraclub.com.br" not in (parsed.netloc or "").lower():
                        continue
                    path = parsed.path
                elif href.startswith("/"):
                    path = href
                else:
                    continue
                parts = [p for p in path.split("?")[0].split("#")[0].strip("/").split("/") if p]
                if len(parts) != 2:
                    continue
                artist_slug, song_slug = parts[0].lower(), parts[1].lower()
                if artist_slug in _CC_NON_SONG_PREFIXES or song_slug.endswith(".html"):
                    continue
                key = (artist_slug, song_slug)
                if key in seen:
                    continue

                # Try structured child elements first (Cifra Club uses <strong> title + <span> artist)
                strong = a.select_one("strong, .song-name, b")
                span = a.select_one("span, .artist-name, small")
                title = _clean_text(strong.get_text(" ", strip=True)) if strong else ""
                artist = _clean_text(span.get_text(" ", strip=True)) if span else ""

                if not title:
                    attr_title = _clean_text(a.get("title") or "")
                    if " - " in attr_title:
                        t_part, a_part = attr_title.split(" - ", 1)
                        title = _clean_text(t_part)
                        artist = artist or _clean_text(a_part)
                    else:
                        raw_txt = _clean_text(a.get_text(" ", strip=True))
                        if " - " in raw_txt:
                            t_part, a_part = raw_txt.split(" - ", 1)
                            title = _clean_text(t_part)
                            artist = artist or _clean_text(a_part)
                        elif raw_txt and len(raw_txt) <= 80:
                            title = raw_txt

                if not _is_valid_cc_song_entry(artist_slug, song_slug, title):
                    continue
                if not artist:
                    artist = artist_slug.replace("-", " ").title()

                seen.add(key)
                results.append({
                    "title": title,
                    "artist": artist,
                    "source": "Cifra Club",
                    "url": f"https://www.cifraclub.com.br/{artist_slug}/{song_slug}/",
                    "alt_url": f"https://www.cifras.com.br/cifra/{artist_slug}/{song_slug}",
                })
                if len(results) >= 25:
                    break
            if len(results) >= 8:
                return results
        except Exception:
            continue
    return results


async def fetch_deezer_chart_top():
    """Fallback to Deezer global/BR top tracks mapped to real Cifra Club URLs."""
    results = []
    seen = set()
    try:
        async with httpx.AsyncClient(follow_redirects=True) as client:
            resp = await client.get(
                "https://api.deezer.com/chart/0/tracks?limit=25",
                headers=HEADERS,
                timeout=6.0,
            )
            if resp.status_code != 200:
                return results
            for item in resp.json().get("data", []):
                title = (item.get("title_short") or item.get("title") or "").strip()
                artist = (item.get("artist", {}).get("name") or "").strip()
                if not title or not artist:
                    continue
                key, obj = _make_deezer_song_item(title, artist, "Cifra Club")
                if not key or key in seen:
                    continue
                seen.add(key)
                results.append(obj)
                if len(results) >= 20:
                    break
    except Exception:
        pass
    return results


@app.get("/api/top")
async def api_top():
    now = time.monotonic()
    if _TOP_CACHE["results"] and (now - _TOP_CACHE["ts"]) < _TOP_CACHE_TTL:
        return JSONResponse({"results": _TOP_CACHE["results"], "cached": True})

    results = await fetch_cifraclub_top()
    if len(results) < 5:
        fallback = await fetch_deezer_chart_top()
        seen = {r["url"].rstrip("/") for r in results}
        for item in fallback:
            u = item["url"].rstrip("/")
            if u not in seen:
                seen.add(u)
                results.append(item)

    if results:
        _TOP_CACHE["ts"] = now
        _TOP_CACHE["results"] = results[:25]
    return JSONResponse({"results": results[:25], "cached": False})


_STYLE_CACHE = {}
_STYLE_SLUG_MAP = {
    "sertanejo": "sertanejo",
    "sertanejo universitario": "sertanejo",
    "rock": "rock",
    "rock nacional": "rock",
    "mpb": "mpb",
    "gospel": "gospelreligioso",
    "louvor": "gospelreligioso",
    "worship": "gospelreligioso",
    "pagode": "pagode",
    "samba": "samba",
    "pop": "pop",
    "pop rock": "pop-rock",
    "forro": "forro",
    "piseiro": "forro",
    "reggae": "reggae",
    "bossa nova": "bossa-nova",
    "axe": "axe",
    "funk": "funk",
    "blues": "blues",
    "jazz": "jazz",
    "country": "country",
    "folk": "folk",
    "indie": "indie",
    "heavy metal": "heavy-metal",
    "punk": "punk-rock",
    "rap": "hip-hop-rap",
    "hip hop": "hip-hop-rap",
    "hip hop/rap": "hip-hop-rap",
    "gospel/religioso": "gospelreligioso",
    "alternativo / indie": "alternativo",
    "r&b": "rb",
    "j-pop/j-rock": "j-popj-rock",
    "marchas/hinos": "marchashinos",
}
for _st_item in _CIFRACLUB_ALL_STYLES:
    _st_k = _norm_ascii_lower(_st_item["name"])
    _STYLE_SLUG_MAP.setdefault(_st_k, _st_item["slug"])

_ALL_STYLES_CACHE = {"ts": 0.0, "styles": []}


async def fetch_cifraclub_all_styles():
    """Fetch full list of musical styles directly from Cifra Club /estilos/, with built-in fallback."""
    now = time.monotonic()
    if _ALL_STYLES_CACHE["styles"] and (now - _ALL_STYLES_CACHE["ts"]) < _TOP_CACHE_TTL:
        return _ALL_STYLES_CACHE["styles"]

    scraped = []
    seen = set()
    for target_url in (
        "https://www.cifraclub.com.br/estilos/",
        "https://m.cifraclub.com.br/estilos/",
    ):
        try:
            status, html_text = await fetch_html(target_url)
            if status != 200 or not html_text:
                continue
            soup = BeautifulSoup(html_text, "html.parser")
            for a in soup.select("a[href*='/estilos/']"):
                href = (a.get("href") or "").strip()
                if not href:
                    continue
                path = urlparse(href).path if href.startswith("http") else href
                parts = [p for p in path.split("?")[0].split("#")[0].strip("/").split("/") if p]
                if len(parts) != 2 or parts[0].lower() != "estilos":
                    continue
                slug = parts[1].lower()
                if not slug or slug in ("todos", "todas", "index") or slug.endswith(".html"):
                    continue
                name = _clean_text(a.get_text(" ", strip=True))
                if not name or len(name) < 2 or len(name) > 40:
                    continue
                if _norm_ascii_lower(name) in _CC_NON_SONG_TITLES:
                    continue
                if slug in seen:
                    continue
                seen.add(slug)
                scraped.append({"name": name, "slug": slug})
                _STYLE_SLUG_MAP.setdefault(_norm_ascii_lower(name), slug)
                _ALL_STYLE_SLUGS.add(slug)
            if len(scraped) >= 15:
                break
        except Exception:
            continue

    if len(scraped) >= 15:
        scraped.sort(key=lambda x: _norm_ascii_lower(x["name"]))
        _ALL_STYLES_CACHE["ts"] = now
        _ALL_STYLES_CACHE["styles"] = scraped
        return scraped

    return list(_CIFRACLUB_ALL_STYLES)


@app.get("/api/styles")
async def api_styles():
    styles = await fetch_cifraclub_all_styles()
    return JSONResponse({"styles": styles})


async def fetch_cifraclub_style_top(style_name: str, mode: str = "top"):
    """Scrape Cifra Club songs for a specific musical style ('top' = Mais acessadas, 'all' = lista completa)."""
    norm = unicodedata.normalize("NFD", (style_name or "").strip().lower())
    norm = "".join(ch for ch in norm if unicodedata.category(ch) != "Mn")
    slug = _STYLE_SLUG_MAP.get(norm) or re.sub(r"[^a-z0-9]+", "-", norm).strip("-")
    if not slug:
        return []
    is_all = (mode or "top").strip().lower() == "all"
    limit = 100 if is_all else 25
    results = []
    seen = set()

    if is_all:
        urls = (
            f"https://www.cifraclub.com.br/mais-acessadas/{slug}/",
            f"https://www.cifraclub.com.br/estilos/{slug}/",
            f"https://m.cifraclub.com.br/mais-acessadas/{slug}/",
            f"https://m.cifraclub.com.br/estilos/{slug}/",
        )
    else:
        urls = (
            f"https://www.cifraclub.com.br/mais-acessadas/{slug}/",
            f"https://m.cifraclub.com.br/mais-acessadas/{slug}/",
        )

    for target_url in urls:
        try:
            status, html_text = await fetch_html(target_url)
            if status != 200 or not html_text:
                continue
            soup = BeautifulSoup(html_text, "html.parser")
            containers = soup.select("ol li a[href], .top-list a[href], .list-links a[href], a[href]")
            for a in containers:
                href = (a.get("href") or "").strip()
                if not href or href.startswith("#") or href.startswith("javascript"):
                    continue
                if href.startswith("http"):
                    parsed = urlparse(href)
                    if "cifraclub.com.br" not in (parsed.netloc or "").lower():
                        continue
                    path = parsed.path
                elif href.startswith("/"):
                    path = href
                else:
                    continue
                parts = [p for p in path.split("?")[0].split("#")[0].strip("/").split("/") if p]
                if len(parts) != 2:
                    continue
                artist_slug, song_slug = parts[0].lower(), parts[1].lower()
                if artist_slug in _CC_NON_SONG_PREFIXES or song_slug.endswith(".html"):
                    continue
                key = (artist_slug, song_slug)
                if key in seen:
                    continue
                strong = a.select_one("strong, .song-name, b")
                span = a.select_one("span, .artist-name, small")
                title = _clean_text(strong.get_text(" ", strip=True)) if strong else ""
                artist = _clean_text(span.get_text(" ", strip=True)) if span else ""
                if not title:
                    attr_title = _clean_text(a.get("title") or "")
                    if " - " in attr_title:
                        t_part, a_part = attr_title.split(" - ", 1)
                        title = _clean_text(t_part)
                        artist = artist or _clean_text(a_part)
                    else:
                        raw_txt = _clean_text(a.get_text(" ", strip=True))
                        if " - " in raw_txt:
                            t_part, a_part = raw_txt.split(" - ", 1)
                            title = _clean_text(t_part)
                            artist = artist or _clean_text(a_part)
                        elif raw_txt and len(raw_txt) <= 80:
                            title = raw_txt
                if not _is_valid_cc_song_entry(artist_slug, song_slug, title):
                    continue
                if not artist:
                    artist = artist_slug.replace("-", " ").title()
                seen.add(key)
                results.append({
                    "title": title,
                    "artist": artist,
                    "url": f"https://www.cifraclub.com.br/{artist_slug}/{song_slug}/",
                    "alt_url": f"https://www.cifras.com.br/cifra/{artist_slug}/{song_slug}",
                })
                if len(results) >= limit:
                    break
            if (not is_all and len(results) >= 5) or len(results) >= limit:
                return results[:limit]
        except Exception:
            continue

    # In 'all' mode, supplement with Cifra Club Solr if HTML returned fewer than 40 songs
    if is_all and len(results) < 40:
        try:
            async with httpx.AsyncClient(follow_redirects=True) as client:
                solr_url = f"https://solr.sscdn.co/cc/h2/?q={quote_plus(style_name)}&rows=60"
                resp = await client.get(
                    solr_url,
                    headers={**HEADERS, "Referer": "https://www.cifraclub.com.br/"},
                    timeout=5.0,
                )
                if resp.status_code == 200:
                    raw = resp.text.strip()
                    if not raw.startswith("{"):
                        m = re.search(r"(\{.*\})", raw, re.DOTALL)
                        if m:
                            raw = m.group(1)
                    data = json.loads(raw)
                    for d in data.get("response", {}).get("docs", []):
                        dns = (d.get("dns") or "").strip("/").lower()
                        song_slug = (d.get("url") or "").strip("/").lower()
                        title = _clean_text(d.get("txt") or "")
                        artist = _clean_text(d.get("art") or "")
                        if not _is_valid_cc_song_entry(dns, song_slug, title):
                            continue
                        key = (dns, song_slug)
                        if key in seen:
                            continue
                        seen.add(key)
                        results.append({
                            "title": title,
                            "artist": artist or dns.replace("-", " ").title(),
                            "url": f"https://www.cifraclub.com.br/{dns}/{song_slug}/",
                            "alt_url": f"https://www.cifras.com.br/cifra/{dns}/{song_slug}",
                        })
                        if len(results) >= limit:
                            break
        except Exception:
            pass

    return results[:limit]


@app.get("/api/style")
async def api_style(
    name: str = Query(..., min_length=1),
    mode: str = Query("top", description="top = Mais acessadas, all = Ver todas"),
):
    clean_mode = "all" if (mode or "").strip().lower() == "all" else "top"
    key = f"{name.strip().lower()}::{clean_mode}"
    limit = 100 if clean_mode == "all" else 25
    now = time.monotonic()
    cached = _STYLE_CACHE.get(key)
    if cached and (now - cached["ts"]) < _TOP_CACHE_TTL:
        return JSONResponse({"style": name, "mode": clean_mode, "results": cached["results"], "cached": True})

    results = await fetch_cifraclub_style_top(name, clean_mode)
    if results:
        _STYLE_CACHE[key] = {"ts": now, "results": results[:limit]}
    return JSONResponse({"style": name, "mode": clean_mode, "results": results[:limit], "cached": False})


async def _suggest_cifraclub_solr(client: httpx.AsyncClient, q: str):
    suggestions = []
    url = f"https://solr.sscdn.co/cc/h2/?q={quote_plus(q)}&rows=12"
    headers = {
        **HEADERS,
        "Referer": "https://www.cifraclub.com.br/",
        "Origin": "https://www.cifraclub.com.br",
        "Accept": "application/json, text/javascript, */*; q=0.01",
    }
    try:
        resp = await client.get(url, headers=headers, timeout=3.5)
        if resp.status_code != 200:
            return suggestions
        raw = resp.text.strip()
        if not raw.startswith("{"):
            m = re.search(r"(\{.*\})", raw, re.DOTALL)
            if m:
                raw = m.group(1)
        data = json.loads(raw)
        for d in data.get("response", {}).get("docs", []):
            txt = (d.get("txt") or "").strip()
            art = (d.get("art") or "").strip()
            dns = (d.get("dns") or "").strip("/")
            slug = (d.get("url") or "").strip("/")
            doc_type = str(d.get("t") or "")
            if not txt:
                continue
            if doc_type == "1" or (not slug and not art):
                suggestions.append({
                    "type": "artist",
                    "label": txt,
                    "sub": "Cantor / Banda",
                    "query": txt,
                })
            elif slug and dns:
                artist_name = art or dns.replace("-", " ").title()
                suggestions.append({
                    "type": "song",
                    "label": txt,
                    "sub": artist_name,
                    "query": f"{txt} {artist_name}".strip(),
                })
    except Exception:
        pass
    return suggestions


async def _suggest_deezer(client: httpx.AsyncClient, q: str):
    suggestions = []
    try:
        art_task = client.get(
            f"https://api.deezer.com/search/artist?q={quote_plus(q)}&limit=5",
            headers=HEADERS,
            timeout=3.5,
        )
        trk_task = client.get(
            f"https://api.deezer.com/search/track?q={quote_plus(q)}&limit=6",
            headers=HEADERS,
            timeout=3.5,
        )
        art_resp, trk_resp = await asyncio.gather(art_task, trk_task, return_exceptions=True)

        if isinstance(art_resp, httpx.Response) and art_resp.status_code == 200:
            for a in art_resp.json().get("data", []):
                name = (a.get("name") or "").strip()
                if name:
                    suggestions.append({
                        "type": "artist",
                        "label": name,
                        "sub": "Cantor / Banda",
                        "query": name,
                    })

        if isinstance(trk_resp, httpx.Response) and trk_resp.status_code == 200:
            for tr in trk_resp.json().get("data", []):
                title = (tr.get("title_short") or tr.get("title") or "").strip()
                artist = (tr.get("artist", {}).get("name") or "").strip()
                if title and artist:
                    suggestions.append({
                        "type": "song",
                        "label": title,
                        "sub": artist,
                        "query": f"{title} {artist}",
                    })
    except Exception:
        pass
    return suggestions


@app.get("/api/suggest")
async def api_suggest(q: str = Query(..., min_length=1)):
    q = q.strip()
    if len(q) < 2 or q.lower().startswith("http"):
        return JSONResponse({"suggestions": []})

    async with httpx.AsyncClient(follow_redirects=True) as client:
        cc_sug, dz_sug = await asyncio.gather(
            _suggest_cifraclub_solr(client, q),
            _suggest_deezer(client, q),
        )

    q_norm = slugify(q)
    merged = []
    seen = set()

    for item in cc_sug + dz_sug:
        key = (item["type"], slugify(item["label"]), slugify(item["sub"]) if item["type"] == "song" else "")
        if not key[1] or key in seen:
            continue
        seen.add(key)
        merged.append(item)

    def sort_score(it):
        lbl_norm = slugify(it["label"])
        starts = 0 if lbl_norm.startswith(q_norm) else (1 if q_norm in lbl_norm else 2)
        type_prio = 0 if it["type"] == "artist" and starts == 0 else (1 if it["type"] == "song" else 2)
        return (starts, type_prio, len(it["label"]))

    merged.sort(key=sort_score)
    return JSONResponse({"suggestions": merged[:8]})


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

    ignore_tokens = (
        "imprimir", "letra", "video", "comentario", "baixar", "enviar",
        "corrigir", "tocar", "afinador", "dicionario", "partitura",
        "guitarpro", "pdf", "estudar", "pro", "aula", "compartilhar",
        "favoritar", "playlist", "ouvir", "traducao", "significado",
    )

    def _is_valid_tail(tail: str) -> bool:
        if not tail or "/" in tail:
            return False
        low = tail.lower()
        if any(tok in low for tok in ignore_tokens):
            return False
        if re.search(r"\.(jpg|jpeg|png|gif|svg|webp|css|js|json|xml|ico)$", low):
            return False
        return True

    def add_ver(label: str, url: str):
        clean_url = (url or "").split("?")[0].split("#")[0].strip()
        if not clean_url:
            return
        if clean_url.startswith("/"):
            clean_url = "https://www.cifraclub.com.br" + clean_url
        clean_url = clean_url.replace("://m.cifraclub.com.br", "://www.cifraclub.com.br")
        key = clean_url.rstrip("/")
        if key in seen:
            return
        seen.add(key)
        label = re.sub(r"\s+", " ", (label or "")).strip()
        if not label or len(label) > 45:
            if "simplificada" in key.lower():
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

    # 1) HTML links under /{artist}/{song}/...
    for a in soup.find_all("a", href=True):
        href = a.get("href", "").strip()
        if not href or href.startswith("#") or href.startswith("javascript"):
            continue
        full_href = href if href.startswith("http") else ("https://www.cifraclub.com.br" + href if href.startswith("/") else "")
        if not full_href or base_path not in full_href:
            continue
        tail = full_href.split(base_path, 1)[1].split("?")[0].split("#")[0].strip("/")
        if not _is_valid_tail(tail):
            continue
        txt = a.get_text(" ", strip=True) or a.get("title") or ""
        add_ver(txt, full_href)

    # 2) <option> elements in version dropdowns if present
    for opt in soup.find_all("option"):
        val = (opt.get("value") or "").strip()
        if val and base_path in val:
            full_href = val if val.startswith("http") else ("https://www.cifraclub.com.br" + val if val.startswith("/") else "")
            tail = full_href.split(base_path, 1)[1].split("?")[0].split("#")[0].strip("/")
            if _is_valid_tail(tail):
                add_ver(opt.get_text(" ", strip=True), full_href)

    # 3) Embedded JS/JSON version lists (Cifra Club often renders extra versions via script data)
    escaped_base = re.escape(base_path)
    url_pattern = re.compile(rf'{escaped_base}([a-zA-Z0-9_-]+(?:\.html)?)')
    for sc in soup.find_all("script"):
        raw_js = sc.string or sc.get_text() or ""
        if not raw_js or song_slug not in raw_js:
            continue
        # Try extracting labeled JSON objects like {"name":"Acústica","url":"/art/song/acustica.html"}
        for m in re.finditer(
            rf'"(?:name|label|title|description)"\s*:\s*"([^"{{}}]{{1,45}})"[^{{}}]{{0,120}}"(?:url|href|slug)"\s*:\s*"([^"]*{escaped_base}[a-zA-Z0-9_-]+(?:\.html)?)"',
            raw_js,
        ):
            lbl, u = m.group(1), m.group(2).replace("\\/", "/")
            tail = u.split(base_path, 1)[1].split("?")[0].split("#")[0].strip("/")
            if _is_valid_tail(tail):
                add_ver(lbl, u)
        for m in url_pattern.finditer(raw_js):
            tail = m.group(1).strip("/")
            if _is_valid_tail(tail):
                add_ver("", base_full + tail)

    add_ver("Simplificada", base_full + "simplificada.html")

    if versions and not any(v["active"] for v in versions):
        versions[0]["active"] = True
    return versions[:30]


def _clean_text(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "")).strip()


def _strip_verified_tag(title: str) -> str:
    t = _clean_text(title)
    if not t:
        return ""
    t = re.sub(r"\s*[\(\[]\s*cifra\s+verificada\s*[\)\]]", "", t, flags=re.IGNORECASE)
    t = re.sub(r"\s*[-–|]\s*cifra\s+verificada\b", "", t, flags=re.IGNORECASE)
    t = re.sub(r"\bcifra\s+verificada\b", "", t, flags=re.IGNORECASE)
    return re.sub(r"\s+", " ", t).strip(" -–|")


_STYLE_NORMALIZE_MAP = {
    "gospelreligioso": "Gospel",
    "gospel/religioso": "Gospel",
    "gospel religioso": "Gospel",
    "gospel": "Gospel",
    "religioso": "Gospel",
    "louvor": "Gospel",
    "worship": "Gospel",
    "sertanejo": "Sertanejo",
    "sertanejo universitario": "Sertanejo",
    "rock": "Rock",
    "rock and roll": "Rock",
    "rock nacional": "Rock Nacional",
    "pop rock": "Pop Rock",
    "pop-rock": "Pop Rock",
    "pop": "Pop",
    "mpb": "MPB",
    "bossa nova": "Bossa Nova",
    "bossa-nova": "Bossa Nova",
    "pagode": "Pagode",
    "samba": "Samba",
    "forro": "Forró",
    "piseiro": "Forró",
    "reggae": "Reggae",
    "axe": "Axé",
    "funk": "Funk",
    "blues": "Blues",
    "jazz": "Jazz",
    "country": "Country",
    "folk": "Folk",
    "indie": "Indie",
    "heavy metal": "Heavy Metal",
    "metal": "Heavy Metal",
    "punk": "Punk",
    "punk rock": "Punk",
    "rap": "Rap",
    "hip hop": "Hip Hop",
    "hip-hop-rap": "Hip Hop",
    "romantica": "Romântica",
    "brega": "Brega",
    "infantil": "Infantil",
    "jovem guarda": "Jovem Guarda",
    "classic rock": "Rock",
    "hard rock": "Rock",
    "alternative": "Indie",
    "alternativo": "Indie",
    "soul": "Soul",
    "r&b": "R&B",
}

_INVALID_STYLE_NAMES = {
    "", "online", "home", "inicio", "início", "cifra club", "cifraclub",
    "cifras", "cifras.com.br", "e-chords", "letras", "letras.mus.br",
    "mais acessadas", "estilos", "musicas", "músicas", "artistas", "chords", "tabs",
}


def _normalize_style_name(raw: str) -> str:
    txt = _clean_text(raw)
    if not txt:
        return ""
    norm = unicodedata.normalize("NFD", txt.lower())
    norm = "".join(ch for ch in norm if unicodedata.category(ch) != "Mn")
    norm = re.sub(r"\s+", " ", norm).strip(" -/|,;")
    if norm in _INVALID_STYLE_NAMES or len(norm) > 35:
        return ""
    if norm in _STYLE_NORMALIZE_MAP:
        return _STYLE_NORMALIZE_MAP[norm]
    norm_dash = norm.replace("-", " ")
    if norm_dash in _STYLE_NORMALIZE_MAP:
        return _STYLE_NORMALIZE_MAP[norm_dash]
    return txt


def _extract_style_from_soup(soup: BeautifulSoup, artist: str = "") -> str:
    artist_low = _clean_text(artist).lower()

    # 1) JSON-LD genre or BreadcrumbList
    for sc in soup.find_all("script", type="application/ld+json"):
        raw = (sc.string or sc.get_text() or "").strip()
        if not raw:
            continue
        try:
            parsed = json.loads(raw)
        except Exception:
            continue
        nodes = parsed if isinstance(parsed, list) else [parsed]
        for node in nodes:
            if not isinstance(node, dict):
                continue
            g = node.get("genre")
            if isinstance(g, list) and g:
                g = g[0]
            if isinstance(g, str):
                st = _normalize_style_name(g)
                if st and st.lower() != artist_low:
                    return st
            if node.get("@type") == "BreadcrumbList":
                items = node.get("itemListElement") or []
                for it in items[1:3]:
                    if not isinstance(it, dict):
                        continue
                    nm = it.get("name") or (it.get("item", {}).get("name") if isinstance(it.get("item"), dict) else "")
                    st = _normalize_style_name(nm or "")
                    if st and st.lower() != artist_low:
                        return st

    # 2) HTML Breadcrumb links (e.g. Cifra Club: Página Inicial > Sertanejo > Artista > Música)
    for sel in (
        "[itemtype*='BreadcrumbList'] a",
        "nav[aria-label*='breadcrumb' i] a",
        ".breadcrumb a",
        "#breadcrumb a",
        "ol.breadcrumb a",
    ):
        links = soup.select(sel)
        if len(links) >= 2:
            for a in links[1:3]:
                href = (a.get("href") or "").lower()
                if "/estilos/" in href or "/mais-acessadas/" in href or len(links) >= 3:
                    st = _normalize_style_name(a.get_text(" ", strip=True))
                    if st and st.lower() != artist_low:
                        return st

    # 3) Explicit style/genre links or inline script genre fields
    for a in soup.select("a[href*='/estilos/']"):
        st = _normalize_style_name(a.get_text(" ", strip=True))
        if st and st.lower() != artist_low:
            return st

    for sc in soup.find_all("script"):
        raw_js = sc.string or ""
        if not raw_js or ("genre" not in raw_js and "style" not in raw_js and "estilo" not in raw_js):
            continue
        m = re.search(r'"(?:genre|genreName|musicGenre|styleName|estilo)"\s*:\s*"([^"\\]{2,32})"', raw_js)
        if m:
            st = _normalize_style_name(m.group(1))
            if st and st.lower() != artist_low:
                return st

    return ""


def _extract_bpm_from_soup(soup: BeautifulSoup, html_text: str = "", content: str = "") -> int:
    def _valid_bpm(raw):
        try:
            v = int(round(float(str(raw).strip())))
            if 30 <= v <= 240:
                return v
        except Exception:
            pass
        return 0

    # 1. Explicit DOM elements / data attributes (Cifra Club, Cifras.com.br, E-Chords)
    if soup is not None:
        for sel in ("[data-bpm]", "#cifra_bpm", ".cifra_bpm", ".js-bpm", ".bpm", "[class*='bpm']"):
            el = soup.select_one(sel)
            if not el:
                continue
            v = _valid_bpm(el.get("data-bpm"))
            if v:
                return v
            txt = el.get_text(" ", strip=True)
            m = re.search(r"\b(\d{2,3})\b", txt)
            if m:
                v = _valid_bpm(m.group(1))
                if v:
                    return v

    # 2. Inline JSON / script metadata (e.g. Cifra Club __NEXT_DATA__ or window config)
    if html_text:
        for pat in (
            r'["\']bpm["\']\s*:\s*["\']?(\d{2,3})(?:\.\d+)?["\']?',
            r'data-bpm\s*=\s*["\'](\d{2,3})["\']',
            r'\bBPM\s*[:=\-–]\s*(\d{2,3})\b',
            r'\b(\d{2,3})\s*BPM\b',
        ):
            m = re.search(pat, html_text, flags=re.IGNORECASE)
            if m:
                v = _valid_bpm(m.group(1))
                if v:
                    return v

    # 3. Fallback inside chord sheet text itself
    if content:
        for pat in (
            r'\bBPM\s*[:=\-–]?\s*(\d{2,3})\b',
            r'\b(\d{2,3})\s*BPM\b',
            r'♩\s*=\s*(\d{2,3})\b',
        ):
            m = re.search(pat, content, flags=re.IGNORECASE)
            if m:
                v = _valid_bpm(m.group(1))
                if v:
                    return v

    return 0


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
    style = _extract_style_from_soup(soup, artist)
    content = pre.get_text() if pre else ""
    versions = extract_cifraclub_versions(soup, current_url) if current_url else []
    return title, artist, key, style, content, versions


def extract_cifras_com_br(soup: BeautifulSoup):
    title_el = soup.select_one("h1")
    artist_el = soup.select_one("h2 a") or soup.select_one("h2")
    pre = soup.select_one("pre#cifra") or soup.select_one("pre.cifra") or soup.select_one("pre")
    title = title_el.get_text(strip=True) if title_el else ""
    artist = artist_el.get_text(strip=True) if artist_el else ""
    content = pre.get_text() if pre else ""
    return title, artist, "", content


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


def _extract_duration_from_soup(soup: BeautifulSoup) -> int:
    if soup is None:
        return 0
    for sc in soup.find_all("script", type="application/ld+json"):
        raw = (sc.string or sc.get_text() or "").strip()
        if not raw or "duration" not in raw:
            continue
        try:
            parsed = json.loads(raw)
        except Exception:
            continue
        nodes = parsed if isinstance(parsed, list) else [parsed]
        for node in nodes:
            if not isinstance(node, dict):
                continue
            dur = str(node.get("duration") or "").strip().upper()
            m = re.match(r"^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$", dur)
            if m:
                secs = int(m.group(1) or 0) * 3600 + int(m.group(2) or 0) * 60 + int(m.group(3) or 0)
                if 30 <= secs <= 1800:
                    return secs
    return 0


async def fetch_and_parse_url(url: str):
    parsed = urlparse(url)
    host = (parsed.netloc or "").lower()
    status_code, html_text = await fetch_html(url)
    if status_code != 200:
        return None, f"HTTP {status_code} em {host}"

    soup = BeautifulSoup(html_text, "html.parser")
    versions = []
    style = ""
    if "cifraclub.com.br" in host:
        title, artist, key, style, content, versions = extract_cifraclub(soup, url)
        source = "Cifra Club"
    elif "cifras.com.br" in host:
        title, artist, key, content = extract_cifras_com_br(soup)
        style = _extract_style_from_soup(soup, artist)
        source = "Cifras.com.br"
    elif "e-chords.com" in host:
        title, artist, key, content = extract_echords(soup)
        style = _extract_style_from_soup(soup, artist)
        source = "E-Chords"
    else:
        title, artist, key, content = extract_generic(soup)
        style = _extract_style_from_soup(soup, artist)
        source = "Letras.mus.br" if "letras.mus.br" in host else host

    if not content or not content.strip():
        return None, f"Sem cifra extraível em {host}"

    content = content.replace("\r\n", "\n").replace("\r", "\n").strip("\n")
    # Remove caracteres invisíveis (zero-width, soft hyphen) e troca espaços "estranhos" por espaço normal,
    # senão os acordes perdem o alinhamento e a detecção de linhas de acorde falha.
    content = re.sub(r"[\u200b-\u200f\u2060\ufeff\u00ad]", "", content)
    content = re.sub(r"[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]", " ", content)
    bpm = _extract_bpm_from_soup(soup, html_text, content)
    title = _strip_verified_tag(title)
    duration_sec = _extract_duration_from_soup(soup)
    duration_source = "html" if duration_sec else "none"
    if not bpm or not duration_sec:
        looked_bpm, looked_dur, _ = await _lookup_bpm_online(title, artist, style)
        if not bpm and looked_bpm:
            bpm = looked_bpm
        if not duration_sec and looked_dur:
            duration_sec = looked_dur
            duration_source = "deezer"
    return {
        "title": title or "Cifra Online",
        "artist": artist or source,
        "key": key or "",
        "bpm": bpm,
        "duration_sec": duration_sec,
        "duration_source": duration_source,
        "style": style or "",
        "source": source,
        "url": url,
        "content": content,
        "versions": versions,
    }, None


_STYLE_DEFAULT_BPM = {
    "gospel": 76,
    "louvor": 76,
    "adoracao": 72,
    "mpb": 88,
    "bossa": 124,
    "sertanejo": 94,
    "modao": 88,
    "rock": 122,
    "pop": 112,
    "pop rock": 118,
    "samba": 96,
    "pagode": 94,
    "reggae": 78,
    "forro": 116,
    "axe": 126,
    "blues": 84,
    "jazz": 108,
    "folk": 98,
    "country": 104,
    "internacional": 106,
    "classica": 84,
}


def _normalize_bpm_match(text: str = "") -> str:
    raw = unicodedata.normalize("NFD", str(text or "").lower())
    raw = "".join(ch for ch in raw if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9\s]+", " ", raw).strip()


def _fallback_bpm_for_style(style: str = "") -> int:
    s = _normalize_bpm_match(style or "")
    for key, val in _STYLE_DEFAULT_BPM.items():
        if key in s:
            return val
    return 96


async def _lookup_bpm_online(title: str, artist: str, style: str = "") -> tuple[int, int, str]:
    """Busca BPM real (e duração em segundos) via API pública do Deezer; cai para estimativa por estilo se não encontrar."""
    clean_title = re.sub(r"\s*\([^)]*\)\s*", " ", str(title or "")).strip()
    clean_artist = str(artist or "").strip()
    if clean_artist.lower() in ("cifra club", "cifras.com.br", "e-chords", "letras.mus.br", "cifra online", "artista desconhecido"):
        clean_artist = ""
    query = f"{clean_artist} {clean_title}".strip()
    found_bpm = 0
    found_dur = 0
    if query:
        try:
            async with httpx.AsyncClient(timeout=4.5, follow_redirects=True) as client:
                r = await client.get(
                    "https://api.deezer.com/search",
                    params={"q": query, "limit": 5},
                    headers={"Accept": "application/json", "User-Agent": HEADERS["User-Agent"]},
                )
                if r.status_code == 200:
                    tracks = (r.json() or {}).get("data") or []
                    norm_t = _normalize_bpm_match(clean_title)
                    norm_a = _normalize_bpm_match(clean_artist)
                    best_track = None
                    best_score = -1
                    for tr in tracks:
                        tt = _normalize_bpm_match(tr.get("title") or "")
                        ta = _normalize_bpm_match((tr.get("artist") or {}).get("name") or "")
                        score = 0
                        if norm_t and (norm_t in tt or tt in norm_t):
                            score += 4
                        if norm_a and (norm_a in ta or ta in norm_a):
                            score += 3
                        if score > best_score:
                            best_score = score
                            best_track = tr
                    if best_track and best_track.get("id"):
                        dur_val = int(best_track.get("duration") or 0)
                        if 30 <= dur_val <= 1800:
                            found_dur = dur_val
                        tr_res = await client.get(
                            f"https://api.deezer.com/track/{best_track['id']}",
                            headers={"Accept": "application/json", "User-Agent": HEADERS["User-Agent"]},
                        )
                        if tr_res.status_code == 200:
                            tr_json = tr_res.json() or {}
                            raw_bpm = tr_json.get("bpm") or 0
                            try:
                                b = int(round(float(raw_bpm)))
                                if 30 <= b <= 240:
                                    found_bpm = b
                            except Exception:
                                pass
                            if not found_dur:
                                dur2 = int(tr_json.get("duration") or 0)
                                if 30 <= dur2 <= 1800:
                                    found_dur = dur2
        except Exception:
            pass
    if found_bpm:
        return found_bpm, found_dur, "deezer"
    return _fallback_bpm_for_style(style), found_dur, "estimated"


@app.get("/api/bpm")
async def api_bpm(
    title: str = Query("", max_length=160),
    artist: str = Query("", max_length=120),
    style: str = Query("", max_length=80),
):
    bpm, duration_sec, source = await _lookup_bpm_online(title, artist, style)
    return {
        "bpm": bpm,
        "duration_sec": duration_sec,
        "duration_source": "deezer" if duration_sec else "none",
        "source": source,
    }


@app.get("/api/cifra")
async def api_cifra(
    url: str = Query(..., min_length=10),
    alt_url: str = Query("", description="URL alternativa caso a principal falhe"),
    title: str = Query("", description="Título da música para fallback via busca"),
    artist: str = Query("", description="Artista da música para fallback via busca"),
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
                detail="Domínio não suportado. Use Cifra Club, Cifras.com.br, E-Chords ou Letras.mus.br.",
            )

    errors = []
    tried = set()
    for u in urls_to_try:
        tried.add(u.rstrip("/"))
        try:
            data, err = await fetch_and_parse_url(u)
            if data:
                return JSONResponse(data)
            if err:
                errors.append(err)
        except Exception as e:
            errors.append(f"{type(e).__name__}: {e}")

    # Fallback: resolve real Cifra Club URL via Solr when a guessed slug or alternate source fails
    search_q = f"{title} {artist}".strip()
    if search_q:
        try:
            async with httpx.AsyncClient(follow_redirects=True) as client:
                cc_matches, _ = await search_cifraclub_solr(client, search_q)
                if not cc_matches and title.strip():
                    cc_matches, _ = await search_cifraclub_solr(client, title.strip())
            for cand in cc_matches[:3]:
                cand_urls = [cand.get("url", "")]
                if cand_urls[0] and "www.cifraclub.com.br" in cand_urls[0]:
                    cand_urls.append(cand_urls[0].replace("://www.cifraclub.com.br", "://m.cifraclub.com.br", 1))
                    cand_urls.append(cand_urls[0].rstrip("/") + "/imprimir.html")
                if cand.get("alt_url"):
                    cand_urls.append(cand["alt_url"])
                for cu in cand_urls:
                    if not cu or cu.rstrip("/") in tried:
                        continue
                    tried.add(cu.rstrip("/"))
                    data, err = await fetch_and_parse_url(cu)
                    if data:
                        return JSONResponse(data)
                    if err:
                        errors.append(err)
        except Exception as e:
            errors.append(f"fallback_{type(e).__name__}")

    raise HTTPException(
        status_code=502,
        detail="Não foi possível baixar a cifra (" + " | ".join(errors[:4]) + ").",
    )


# ---- SETLIST COVER ART (SONG/ALBUM COVERS + ARTIST FALLBACK) ----
_SONG_COVER_CACHE = {}
_ARTIST_PHOTO_CACHE = {}
_SETLIST_ART_CACHE = {}
_STYLE_ICONIC_ARTISTS = [
    (("sertanejo", "modao", "viola", "caipira", "sofr"), ["Chitãozinho & Xororó", "Bruno & Marrone", "Jorge & Mateus"]),
    (("rock nacional", "rock", "pop rock", "indie", "alternativo"), ["Legião Urbana", "Skank", "Capital Inicial"]),
    (("mpb", "bossa", "brasil"), ["Djavan", "Alceu Valença", "Marisa Monte"]),
    (("gospel", "louvor", "worship", "igreja", "religioso", "harpa", "adoracao"), ["Gabriela Rocha", "Fernandinho", "Aline Barros"]),
    (("pagode", "samba"), ["Grupo Revelação", "Raça Negra", "Zeca Pagodinho"]),
    (("forro", "xote", "piseiro", "arrocha", "vaquejada"), ["Falamansa", "Luiz Gonzaga", "João Gomes"]),
    (("reggae", "roots", "luau", "praia"), ["Natiruts", "Armandinho", "Bob Marley"]),
    (("pop", "hits"), ["ANAVITÓRIA", "Melim", "Jota Quest"]),
    (("acustico", "barzinho", "voz e violao", "violao", "ensaio"), ["Seu Jorge", "Nando Reis", "Tiago Iorc"]),
    (("metal", "heavy", "hard rock", "grunge", "punk"), ["Metallica", "Nirvana", "Iron Maiden"]),
    (("blues", "jazz", "soul"), ["B.B. King", "John Mayer", "Frank Sinatra"]),
    (("country", "folk"), ["Johnny Cash", "Ed Sheeran", "Bob Dylan"]),
    (("internacional", "classic", "anos 80", "80s", "90s"), ["Coldplay", "Queen", "The Beatles"]),
    (("axe", "carnaval", "baiano"), ["Ivete Sangalo", "Chiclete com Banana", "Banda Eva"]),
    (("rap", "hip hop", "trap", "funk"), ["Charlie Brown Jr.", "Emicida", "Racionais MC's"]),
]
_DEFAULT_ART_ARTISTS = ["Legião Urbana", "Djavan", "Jorge & Mateus"]
_GENERIC_ARTIST_NAMES = {"", "artista", "importado", "online", "desconhecido", "sem artista", "varios", "vários", "cifra club", "cifras.com.br", "outros"}


def _pick_style_artists(style: str, name: str):
    hay = f"{_norm_ascii_lower(style)} {_norm_ascii_lower(name)}".strip()
    if hay:
        for keys, artists in _STYLE_ICONIC_ARTISTS:
            if any(k in hay for k in keys):
                return list(artists)
    return list(_DEFAULT_ART_ARTISTS)


def _clean_song_title_for_art(title: str) -> str:
    t = re.sub(r"\s*[\(\[].*?[\)\]]", "", title or "")
    t = re.sub(r"\s*[-–]\s*(?:cifra.*|simplificada.*|ao vivo.*|ac[uú]stic[oa].*)$", "", t, flags=re.IGNORECASE)
    return _clean_text(t) or _clean_text(title)


def _is_valid_deezer_img(url: str) -> bool:
    u = (url or "").strip()
    if not u or not u.startswith("http"):
        return False
    low = u.lower()
    if "/artist//" in low or "/cover//" in low or "images/artist//" in low or "images/cover//" in low:
        return False
    return True


async def _fetch_deezer_song_cover(client: httpx.AsyncClient, title: str, artist: str):
    clean_t = _clean_song_title_for_art(title)
    clean_a = _clean_text(artist)
    if _norm_ascii_lower(clean_a) in _GENERIC_ARTIST_NAMES:
        clean_a = ""
    if not clean_t:
        return None
    key = f"{_norm_ascii_lower(clean_t)}::{_norm_ascii_lower(clean_a)}"
    cached = _SONG_COVER_CACHE.get(key)
    if cached is not None:
        return cached or None

    queries = []
    if clean_a:
        queries.append(f"{clean_a} {clean_t}")
    queries.append(clean_t)

    for q_str in queries:
        try:
            resp = await client.get(
                f"https://api.deezer.com/search/track?q={quote_plus(q_str)}&limit=3",
                headers=HEADERS,
                timeout=5.0,
            )
            if resp.status_code != 200:
                continue
            for item in resp.json().get("data", []):
                alb = item.get("album") or {}
                art = item.get("artist") or {}
                pic = (
                    alb.get("cover_medium")
                    or alb.get("cover_big")
                    or alb.get("cover")
                    or art.get("picture_medium")
                    or ""
                ).strip()
                if _is_valid_deezer_img(pic):
                    res = {
                        "name": (item.get("title_short") or clean_t).strip(),
                        "artist": (art.get("name") or clean_a).strip(),
                        "url": pic,
                    }
                    _SONG_COVER_CACHE[key] = res
                    return res
        except Exception:
            continue

    _SONG_COVER_CACHE[key] = False
    return None


async def _fetch_deezer_artist_photo(client: httpx.AsyncClient, artist_name: str):
    clean = _clean_text(artist_name)
    key = _norm_ascii_lower(clean)
    if not key or key in _GENERIC_ARTIST_NAMES:
        return None
    cached = _ARTIST_PHOTO_CACHE.get(key)
    if cached is not None:
        return cached or None
    try:
        resp = await client.get(
            f"https://api.deezer.com/search/artist?q={quote_plus(clean)}&limit=3",
            headers=HEADERS,
            timeout=5.0,
        )
        if resp.status_code != 200:
            return None
        for item in resp.json().get("data", []):
            pic = (
                item.get("picture_medium")
                or item.get("picture_big")
                or item.get("picture")
                or item.get("picture_small")
                or ""
            ).strip()
            if not _is_valid_deezer_img(pic):
                continue
            res = {"name": (item.get("name") or clean).strip(), "url": pic}
            _ARTIST_PHOTO_CACHE[key] = res
            return res
    except Exception:
        return None
    _ARTIST_PHOTO_CACHE[key] = False
    return None


@app.get("/api/setlist-art")
async def api_setlist_art(
    songs: str = Query("", description="Pares titulo::artista separados por ||"),
    artists: str = Query("", description="Nomes dos artistas separados por vírgula"),
    style: str = Query("", description="Estilo predominante do setlist"),
    name: str = Query("", description="Nome do setlist"),
):
    song_pairs = []
    seen_songs = set()
    for raw_pair in (songs or "").split("||"):
        raw_pair = raw_pair.strip()
        if not raw_pair:
            continue
        if "::" in raw_pair:
            t_part, a_part = raw_pair.split("::", 1)
        else:
            t_part, a_part = raw_pair, ""
        t_clean = _clean_song_title_for_art(t_part)
        a_clean = _clean_text(a_part)
        sk = f"{_norm_ascii_lower(t_clean)}::{_norm_ascii_lower(a_clean)}"
        if t_clean and sk not in seen_songs:
            seen_songs.add(sk)
            song_pairs.append((t_clean, a_clean))
        if len(song_pairs) >= 8:
            break

    cache_key = "v2:" + "|".join(f"{_norm_ascii_lower(t)}:{_norm_ascii_lower(a)}" for t, a in song_pairs) + f"#{_norm_ascii_lower(style)}#{_norm_ascii_lower(name)}"
    now = time.monotonic()
    cached_res = _SETLIST_ART_CACHE.get(cache_key)
    if cached_res and (now - cached_res["ts"]) < 3600.0:
        return JSONResponse({"images": cached_res["images"], "cached": True})

    images = []
    used_urls = set()
    async with httpx.AsyncClient(follow_redirects=True) as client:
        # 1) Prioritize covers of the actual songs added to the setlist
        if song_pairs:
            fetched_songs = await asyncio.gather(
                *[_fetch_deezer_song_cover(client, t, a) for t, a in song_pairs],
                return_exceptions=True,
            )
            for item in fetched_songs:
                if isinstance(item, dict) and item.get("url") and item["url"] not in used_urls:
                    used_urls.add(item["url"])
                    images.append(item)

        # 2) Fallback when setlist is empty or songs didn't yield enough covers
        if not images:
            raw_artists = [_clean_text(a) for a in (artists or "").split(",") if _clean_text(a)]
            candidates = []
            seen_a = set()
            for a in raw_artists:
                nk = _norm_ascii_lower(a)
                if nk and nk not in _GENERIC_ARTIST_NAMES and nk not in seen_a:
                    seen_a.add(nk)
                    candidates.append(a)
                if len(candidates) >= 4:
                    break
            if len(candidates) < 3:
                for fallback_art in _pick_style_artists(style, name):
                    nk = _norm_ascii_lower(fallback_art)
                    if nk not in seen_a:
                        seen_a.add(nk)
                        candidates.append(fallback_art)
                    if len(candidates) >= 4:
                        break
            fetched_arts = await asyncio.gather(
                *[_fetch_deezer_artist_photo(client, a) for a in candidates[:4]],
                return_exceptions=True,
            )
            for item in fetched_arts:
                if isinstance(item, dict) and item.get("url") and item["url"] not in used_urls:
                    used_urls.add(item["url"])
                    images.append(item)

    if images:
        _SETLIST_ART_CACHE[cache_key] = {"ts": now, "images": images[:8]}
    return JSONResponse({"images": images[:8], "cached": False})
