use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State, WebviewWindow};
use uuid::Uuid;

type AppState = Mutex<PathBuf>;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    pub id: String,
    pub name: String,
    pub image: String,
    pub banner_image: String,
    pub rating: f64,
    pub date_finished: String,
    pub genre: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NewGame {
    pub name: String,
    #[serde(default)]
    pub image: String,
    #[serde(default)]
    pub banner_image: String,
    #[serde(default)]
    pub rating: f64,
    #[serde(default)]
    pub date_finished: String,
    #[serde(default)]
    pub genre: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SteamGame {
    pub id: String,
    pub name: String,
    pub image: String,
    pub banner_image: Option<String>,
    pub genre: Option<String>,
    pub description: Option<String>,
    pub released_date: Option<String>,
    pub metacritic_score: Option<u16>,
}

#[derive(Debug, Deserialize)]
struct SteamSearchResponse {
    #[serde(default)]
    items: Vec<SteamSearchItem>,
}

#[derive(Debug, Deserialize)]
struct SteamSearchItem {
    id: u64,
    name: String,
    tiny_image: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SteamDetails {
    steam_appid: Option<u64>,
    name: Option<String>,
    header_image: Option<String>,
    short_description: Option<String>,
    genres: Option<Vec<SteamGenre>>,
    release_date: Option<SteamReleaseDate>,
    metacritic: Option<SteamMetacritic>,
}

#[derive(Debug, Deserialize)]
struct SteamGenre {
    description: String,
}

#[derive(Debug, Deserialize)]
struct SteamReleaseDate {
    date: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SteamMetacritic {
    score: Option<u16>,
}

#[derive(Debug, Deserialize)]
struct SteamDetailsEnvelope {
    success: bool,
    data: Option<SteamDetails>,
}

fn connection(state: &State<'_, AppState>) -> Result<Connection, String> {
    let path = state
        .lock()
        .map_err(|_| "Banco local indisponível".to_string())?
        .clone();

    let connection = Connection::open(path)
        .map_err(|error| format!("Não foi possível abrir o banco: {error}"))?;
    connection
        .busy_timeout(std::time::Duration::from_secs(5))
        .map_err(|error| format!("Não foi possível preparar o banco local: {error}"))?;
    Ok(connection)
}

fn clean_text(value: String) -> String {
    value.trim().to_string()
}

fn normalize_game(game: Game) -> Game {
    Game {
        id: clean_text(game.id),
        name: {
            let name = clean_text(game.name);
            if name.is_empty() { "Jogo sem nome".into() } else { name }
        },
        image: clean_text(game.image),
        banner_image: clean_text(game.banner_image),
        rating: if game.rating.is_finite() {
            game.rating.clamp(0.0, 10.0)
        } else {
            0.0
        },
        date_finished: clean_text(game.date_finished),
        genre: clean_text(game.genre),
    }
}

fn game_from_new(input: NewGame) -> Game {
    normalize_game(Game {
        id: Uuid::new_v4().to_string(),
        name: input.name,
        image: input.image,
        banner_image: input.banner_image,
        rating: input.rating,
        date_finished: input.date_finished,
        genre: input.genre,
    })
}

fn game_from_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<Game> {
    Ok(Game {
        id: row.get(0)?,
        name: row.get(1)?,
        image: row.get::<_, Option<String>>(2)?.unwrap_or_default(),
        banner_image: row.get::<_, Option<String>>(3)?.unwrap_or_default(),
        rating: row.get::<_, Option<f64>>(4)?.unwrap_or(0.0),
        date_finished: row.get::<_, Option<String>>(5)?.unwrap_or_default(),
        genre: row.get::<_, Option<String>>(6)?.unwrap_or_default(),
    })
}

#[tauri::command]
fn get_all_games(state: State<'_, AppState>) -> Result<Vec<Game>, String> {
    let connection = connection(&state)?;
    let mut statement = connection
        .prepare("SELECT id, name, image, bannerImage, rating, dateFinished, genre FROM games ORDER BY rowid DESC")
        .map_err(|error| error.to_string())?;
    let rows = statement
        .query_map([], game_from_row)
        .map_err(|error| error.to_string())?;

    rows.map(|row| {
        row.map(normalize_game)
            .map_err(|error| error.to_string())
    })
    .collect()
}

#[tauri::command]
fn add_game(input: NewGame, state: State<'_, AppState>) -> Result<Game, String> {
    let game = game_from_new(input);
    let connection = connection(&state)?;
    connection
        .execute(
            "INSERT INTO games (id, name, image, bannerImage, rating, dateFinished, genre) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                &game.id,
                &game.name,
                &game.image,
                &game.banner_image,
                game.rating,
                &game.date_finished,
                &game.genre,
            ],
        )
        .map_err(|error| format!("Não foi possível salvar o jogo: {error}"))?;
    Ok(game)
}

#[tauri::command]
fn update_game(game: Game, state: State<'_, AppState>) -> Result<Game, String> {
    let game = normalize_game(game);
    if game.id.is_empty() {
        return Err("Identificador do jogo inválido".into());
    }

    let connection = connection(&state)?;
    let updated = connection
        .execute(
            "UPDATE games SET name = ?2, image = ?3, bannerImage = ?4, rating = ?5, dateFinished = ?6, genre = ?7 WHERE id = ?1",
            params![&game.id, &game.name, &game.image, &game.banner_image, game.rating, &game.date_finished, &game.genre],
        )
        .map_err(|error| format!("Não foi possível atualizar o jogo: {error}"))?;
    if updated == 0 {
        return Err("O jogo não existe mais na biblioteca".into());
    }
    Ok(game)
}

#[tauri::command]
fn delete_game(id: String, state: State<'_, AppState>) -> Result<(), String> {
    let id = clean_text(id);
    if id.is_empty() {
        return Err("Identificador do jogo inválido".into());
    }

    let connection = connection(&state)?;
    connection
        .execute("DELETE FROM games WHERE id = ?1", [&id])
        .map_err(|error| format!("Não foi possível remover o jogo: {error}"))?;
    Ok(())
}

#[tauri::command]
async fn steam_search(query: String, client: State<'_, reqwest::Client>) -> Result<Vec<SteamGame>, String> {
    let query = query.trim();
    if query.is_empty() {
        return Ok(vec![]);
    }

    let response = client
        .get("https://store.steampowered.com/api/storesearch/")
        .query(&[("term", query), ("cc", "BR")])
        .send()
        .await
        .map_err(|error| format!("Falha na busca Steam: {error}"))?;
    if !response.status().is_success() {
        return Err(format!("Steam respondeu com HTTP {}", response.status()));
    }

    let payload = response
        .json::<SteamSearchResponse>()
        .await
        .map_err(|error| format!("Resposta Steam inválida: {error}"))?;
    Ok(payload
        .items
        .into_iter()
        .map(|item| SteamGame {
            id: item.id.to_string(),
            name: item.name,
            image: item.tiny_image.unwrap_or_default(),
            banner_image: None,
            genre: None,
            description: None,
            released_date: None,
            metacritic_score: None,
        })
        .collect())
}

fn is_allowed_image_url(value: &str) -> bool {
    let Ok(parsed) = url::Url::parse(value) else { return false };
    parsed.scheme() == "https"
        && matches!(
            parsed.host_str().unwrap_or_default(),
            "steamcdn-a.akamaihd.net"
                | "cdn.akamai.steamstatic.com"
                | "shared.akamai.steamstatic.com"
        )
}

async fn first_valid_image(
    client: &reqwest::Client,
    candidates: impl IntoIterator<Item = String>,
    fallback: String,
) -> String {
    for candidate in candidates {
        if !is_allowed_image_url(&candidate) {
            continue;
        }
        if client
            .head(&candidate)
            .send()
            .await
            .map(|response| response.status().is_success())
            .unwrap_or(false)
        {
            return candidate;
        }
    }
    fallback
}

#[tauri::command]
async fn steam_details(
    app_id: String,
    search_image: Option<String>,
    client: State<'_, reqwest::Client>,
) -> Result<Option<SteamGame>, String> {
    let app_id = app_id.trim();
    if app_id.is_empty() || !app_id.chars().all(|character| character.is_ascii_digit()) {
        return Err("Identificador Steam inválido".into());
    }

    let response = client
        .get("https://store.steampowered.com/api/appdetails/")
        .query(&[("appids", app_id)])
        .send()
        .await
        .map_err(|error| format!("Falha ao carregar detalhes Steam: {error}"))?;
    if !response.status().is_success() {
        return Err(format!("Steam respondeu com HTTP {}", response.status()));
    }

    let payload = response
        .json::<HashMap<String, SteamDetailsEnvelope>>()
        .await
        .map_err(|error| format!("Detalhes Steam inválidos: {error}"))?;
    let Some(entry) = payload.get(app_id) else { return Ok(None) };
    let Some(details) = entry.data.as_ref().filter(|_| entry.success) else { return Ok(None) };
    let Some(name) = details.name.clone() else { return Ok(None) };
    let steam_cdn = format!("https://cdn.akamai.steamstatic.com/steam/apps/{app_id}");
    let header_image = details.header_image.clone();

    let cover_candidates = [
        format!("{steam_cdn}/library_600x900.jpg"),
        format!("{steam_cdn}/library_600x900_2x.jpg"),
        format!("{steam_cdn}/capsule_616x353.jpg"),
        header_image.clone().unwrap_or_default(),
    ];
    let banner_candidates = [format!("{steam_cdn}/header.jpg"), header_image.unwrap_or_default()];
    let image = first_valid_image(&client, cover_candidates, search_image.unwrap_or_default()).await;
    let banner_image = first_valid_image(&client, banner_candidates, String::new()).await;

    Ok(Some(SteamGame {
        id: details.steam_appid.unwrap_or_else(|| app_id.parse().unwrap_or_default()).to_string(),
        name,
        image,
        banner_image: (!banner_image.is_empty()).then_some(banner_image),
        genre: details.genres.as_ref().map(|genres| {
            genres.iter().map(|genre| genre.description.as_str()).collect::<Vec<_>>().join(", ")
        }).filter(|genre| !genre.is_empty()),
        description: details.short_description.clone(),
        released_date: details.release_date.as_ref().and_then(|date| date.date.clone()),
        metacritic_score: details.metacritic.as_ref().and_then(|score| score.score),
    }))
}

fn steam_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .user_agent(concat!(env!("CARGO_PKG_NAME"), "/", env!("CARGO_PKG_VERSION")))
        .build()
        .map_err(|error| format!("Não foi possível iniciar a conexão Steam: {error}"))
}

#[tauri::command]
async fn window_minimize(window: WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|error| error.to_string())
}

#[tauri::command]
async fn window_toggle_maximize(window: WebviewWindow) -> Result<(), String> {
    if window.is_maximized().map_err(|error| error.to_string())? {
        window.unmaximize().map_err(|error| error.to_string())
    } else {
        window.maximize().map_err(|error| error.to_string())
    }
}

#[tauri::command]
async fn window_close(window: WebviewWindow) -> Result<(), String> {
    window.close().map_err(|error| error.to_string())
}

fn legacy_database_paths(app: &AppHandle) -> Vec<PathBuf> {
    let mut paths = Vec::new();
    if let Ok(config_dir) = app.path().app_config_dir() {
        if let Some(parent) = config_dir.parent() {
            paths.push(parent.join("game-tracker").join("games.db"));
        }
    }
    if let Ok(data_dir) = app.path().app_data_dir() {
        if let Some(parent) = data_dir.parent() {
            let legacy_dir = match std::env::consts::OS {
                "windows" => std::env::var_os("APPDATA").map(PathBuf::from),
                "macos" => std::env::var_os("HOME")
                    .map(|home| PathBuf::from(home).join("Library/Application Support")),
                _ => std::env::var_os("XDG_CONFIG_HOME")
                    .map(PathBuf::from)
                    .or_else(|| std::env::var_os("HOME").map(|home| PathBuf::from(home).join(".config"))),
            };
            if let Some(directory) = legacy_dir {
                paths.push(directory.join("game-tracker").join("games.db"));
            }
            paths.push(parent.join("game-tracker").join("games.db"));
        }
    }
    paths.sort();
    paths.dedup();
    paths
}

fn import_legacy_database(connection: &Connection, paths: Vec<PathBuf>) -> Result<(), String> {
    for legacy_path in paths {
        if !legacy_path.try_exists().map_err(|error| error.to_string())? {
            continue;
        }
        let legacy = Connection::open_with_flags(legacy_path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(|error| error.to_string())?;
        let has_genre: bool = legacy
            .query_row(
                "SELECT 1 FROM pragma_table_info('games') WHERE name = 'genre'",
                [],
                |_| Ok(true),
            )
            .optional()
            .map_err(|error| error.to_string())?
            .unwrap_or(false);
        let query = if has_genre {
            "SELECT id, name, image, bannerImage, rating, dateFinished, genre FROM games"
        } else {
            "SELECT id, name, image, bannerImage, rating, dateFinished, NULL FROM games"
        };
        let mut statement = legacy.prepare(query).map_err(|error| error.to_string())?;
        let rows = statement
            .query_map([], game_from_row)
            .map_err(|error| error.to_string())?;
        for row in rows {
            let game = normalize_game(row.map_err(|error| error.to_string())?);
            connection
                .execute(
                    "INSERT OR IGNORE INTO games (id, name, image, bannerImage, rating, dateFinished, genre) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                    params![&game.id, &game.name, &game.image, &game.banner_image, game.rating, &game.date_finished, &game.genre],
                )
                .map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

fn initialize_database(app: &AppHandle) -> Result<PathBuf, String> {
    let path = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("Não foi possível localizar os dados locais: {error}"))?
        .join("games.db");
    std::fs::create_dir_all(path.parent().unwrap_or(path.as_path()))
        .map_err(|error| format!("Não foi possível criar os dados locais: {error}"))?;

    let mut connection = Connection::open(&path).map_err(|error| error.to_string())?;
    connection
        .busy_timeout(std::time::Duration::from_secs(5))
        .map_err(|error| error.to_string())?;
    connection
        .execute_batch(
            "PRAGMA journal_mode = WAL;
             CREATE TABLE IF NOT EXISTS games (
                id TEXT PRIMARY KEY NOT NULL,
                name TEXT NOT NULL,
                image TEXT,
                bannerImage TEXT,
                rating REAL DEFAULT 0,
                dateFinished TEXT,
                genre TEXT
             );
             CREATE TABLE IF NOT EXISTS app_metadata (
                key TEXT PRIMARY KEY NOT NULL,
                value TEXT NOT NULL
             );",
        )
        .map_err(|error| format!("Não foi possível inicializar o banco: {error}"))?;

    let imported: Option<String> = connection
        .query_row(
            "SELECT value FROM app_metadata WHERE key = 'legacy_imported'",
            [],
            |row| row.get(0),
        )
        .optional()
        .map_err(|error| error.to_string())?;
    if imported.as_deref() != Some("1") {
        let transaction = connection
            .transaction()
            .map_err(|error| error.to_string())?;
        import_legacy_database(&transaction, legacy_database_paths(app))?;
        transaction
            .execute(
                "INSERT INTO app_metadata (key, value) VALUES ('legacy_imported', '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                [],
            )
            .map_err(|error| error.to_string())?;
        transaction.commit().map_err(|error| error.to_string())?;
    }
    Ok(path)
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            app.manage(steam_client().map_err(std::io::Error::other)?);
            let path = initialize_database(app.handle())
                .map_err(|error| std::io::Error::new(std::io::ErrorKind::Other, error))?;
            app.manage(Mutex::new(path));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_all_games,
            add_game,
            update_game,
            delete_game,
            steam_search,
            steam_details,
            window_minimize,
            window_toggle_maximize,
            window_close
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar GameList");
}
