use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PathValidation {
    pub game_exists: bool,
    pub cars_dir_exists: bool,
    pub tracks_dir_exists: bool,
    pub setups_exists: bool,
    pub telemetry_exists: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedPaths {
    pub game_path: Option<String>,
    pub setups_path: Option<String>,
    pub telemetry_path: Option<String>,
}

#[derive(Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct CarSpecsPayload {
    pub bhp: Option<String>,
    pub torque: Option<String>,
    pub weight: Option<String>,
    pub topspeed: Option<String>,
    pub acceleration: Option<String>,
    pub pwratio: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CarSummaryPayload {
    pub id: String,
    pub name: String,
    pub brand: String,
    pub car_class: String,
    pub tags: Vec<String>,
    pub specs: CarSpecsPayload,
    pub has_open_data: bool,
    pub has_data_acd: bool,
    pub year: Option<u32>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackLayoutPayload {
    pub id: String,
    pub name: String,
    pub length: Option<String>,
    pub pitboxes: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackSummaryPayload {
    pub id: String,
    pub name: String,
    pub country: Option<String>,
    pub city: Option<String>,
    pub length: Option<String>,
    pub layouts: Vec<TrackLayoutPayload>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RawCarDataFiles {
    pub setup_ini: Option<String>,
    pub final_rto: Option<String>,
    pub tyres_ini: Option<String>,
    pub ui_car_json: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SetupFileEntry {
    pub id: String,
    pub name: String,
    pub file_name: String,
    pub folder: String,
    pub full_path: String,
    pub modified_at_ms: u64,
    pub is_generic: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveSetupPayload {
    pub setups_path: String,
    pub car_id: String,
    pub target_folder: String,
    pub file_name: String,
    pub content: String,
    pub overwrite: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveSetupResponse {
    pub status: String,
    pub full_path: String,
    pub backup_path: Option<String>,
}

fn read_text_lossy(path: &Path) -> Option<String> {
    let bytes = fs::read(path).ok()?;
    Some(String::from_utf8_lossy(&bytes).into_owned())
}

/// Parser tolerante para JSONs de mods do Assetto Corsa (BOM, quebras literais em string e trailing commas).
fn parse_lenient_json(raw: &str) -> Option<Value> {
    let trimmed = raw.trim_start_matches('\u{FEFF}').trim();
    if trimmed.is_empty() {
        return None;
    }
    if let Ok(val) = serde_json::from_str::<Value>(trimmed) {
        return Some(val);
    }

    let mut sanitized = String::with_capacity(trimmed.len() + 32);
    let mut in_string = false;
    let mut escaped = false;

    for ch in trimmed.chars() {
        if in_string {
            if escaped {
                sanitized.push(ch);
                escaped = false;
            } else if ch == '\\' {
                sanitized.push(ch);
                escaped = true;
            } else if ch == '"' {
                sanitized.push(ch);
                in_string = false;
            } else if ch == '\n' {
                sanitized.push_str("\\n");
            } else if ch == '\r' {
                sanitized.push_str("\\r");
            } else if ch == '\t' {
                sanitized.push_str("\\t");
            } else if ch.is_control() {
                sanitized.push(' ');
            } else {
                sanitized.push(ch);
            }
        } else {
            if ch == '"' {
                in_string = true;
            }
            sanitized.push(ch);
        }
    }

    // Remove vírgula sobrando antes de } ou ] fora de strings
    let mut no_trailing = String::with_capacity(sanitized.len());
    let chars: Vec<char> = sanitized.chars().collect();
    let mut i = 0;
    in_string = false;
    escaped = false;
    while i < chars.len() {
        let ch = chars[i];
        if in_string {
            no_trailing.push(ch);
            if escaped {
                escaped = false;
            } else if ch == '\\' {
                escaped = true;
            } else if ch == '"' {
                in_string = false;
            }
        } else if ch == '"' {
            in_string = true;
            no_trailing.push(ch);
        } else if ch == ',' {
            let mut j = i + 1;
            while j < chars.len() && chars[j].is_whitespace() {
                j += 1;
            }
            if j < chars.len() && (chars[j] == '}' || chars[j] == ']') {
                // ignora vírgula sobrando
            } else {
                no_trailing.push(ch);
            }
        } else {
            no_trailing.push(ch);
        }
        i += 1;
    }

    serde_json::from_str::<Value>(&no_trailing).ok()
}

fn json_str(obj: &Value, key: &str) -> Option<String> {
    obj.get(key)
        .and_then(|v| v.as_str())
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

fn json_str_or_num(obj: &Value, key: &str) -> Option<String> {
    let val = obj.get(key)?;
    if let Some(s) = val.as_str() {
        let t = s.trim();
        if !t.is_empty() {
            return Some(t.to_string());
        }
    } else if let Some(n) = val.as_i64() {
        return Some(n.to_string());
    } else if let Some(n) = val.as_u64() {
        return Some(n.to_string());
    }
    None
}

fn validate_single_segment(segment: &str, field_name: &str) -> Result<String, String> {
    let trimmed = segment.trim();
    if trimmed.is_empty() {
        return Err(format!("Campo '{}' não pode ser vazio.", field_name));
    }
    if trimmed == "." || trimmed == ".." {
        return Err(format!("Valor inválido para '{}'.", field_name));
    }
    let invalid_chars = ['/', '\\', ':', '*', '?', '"', '<', '>', '|'];
    if trimmed.chars().any(|c| invalid_chars.contains(&c) || c.is_control()) {
        return Err(format!(
            "O nome '{}' contém caracteres não permitidos em arquivos do Windows.",
            trimmed
        ));
    }
    let path = Path::new(trimmed);
    let mut components = path.components();
    match (components.next(), components.next()) {
        (Some(Component::Normal(_)), None) => Ok(trimmed.to_string()),
        _ => Err(format!("Segmento de caminho inválido em '{}'.", field_name)),
    }
}

fn ensure_ini_extension(file_name: &str) -> String {
    if file_name.to_ascii_lowercase().ends_with(".ini") {
        file_name.to_string()
    } else {
        format!("{}.ini", file_name)
    }
}

fn modified_ms(path: &Path) -> u64 {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn parse_steam_library_paths(vdf_content: &str) -> Vec<PathBuf> {
    let mut libs = Vec::new();
    for line in vdf_content.lines() {
        let trimmed = line.trim();
        let mut quoted = Vec::new();
        let mut in_quotes = false;
        let mut current = String::new();
        let mut chars = trimmed.chars().peekable();
        while let Some(ch) = chars.next() {
            if ch == '\\' && in_quotes {
                if let Some(next_ch) = chars.next() {
                    current.push(next_ch);
                }
            } else if ch == '"' {
                if in_quotes {
                    quoted.push(std::mem::take(&mut current));
                    in_quotes = false;
                } else {
                    in_quotes = true;
                }
            } else if in_quotes {
                current.push(ch);
            }
        }
        if quoted.len() >= 2 && quoted[0].eq_ignore_ascii_case("path") && !quoted[1].is_empty() {
            libs.push(PathBuf::from(&quoted[1]));
        }
    }
    libs
}

fn detect_game_path_on_machine() -> Option<String> {
    let mut steam_roots: Vec<PathBuf> = Vec::new();
    if let Ok(pf86) = std::env::var("ProgramFiles(x86)") {
        steam_roots.push(PathBuf::from(pf86).join("Steam"));
    }
    if let Ok(pf) = std::env::var("ProgramFiles") {
        steam_roots.push(PathBuf::from(pf).join("Steam"));
    }

    let mut library_roots: Vec<PathBuf> = Vec::new();
    for steam_root in &steam_roots {
        library_roots.push(steam_root.clone());
        let vdf_path = steam_root.join("steamapps").join("libraryfolders.vdf");
        if let Some(vdf_text) = read_text_lossy(&vdf_path) {
            library_roots.extend(parse_steam_library_paths(&vdf_text));
        }
    }

    // Verifica raízes comuns em drives locais (C..H) sem assumir um drive específico
    for drive in ['C', 'D', 'E', 'F', 'G', 'H'] {
        let root = PathBuf::from(format!("{}:\\", drive));
        if !root.exists() {
            continue;
        }
        library_roots.push(root.join("SteamLibrary"));
        library_roots.push(root.join("Steam"));
        library_roots.push(root.join("Games").join("SteamLibrary"));
    }

    for lib in library_roots {
        let candidate = lib.join("steamapps").join("common").join("assettocorsa");
        if candidate.join("content").join("cars").is_dir() {
            return Some(candidate.to_string_lossy().into_owned());
        }
    }

    None
}

fn detect_documents_candidates() -> Vec<PathBuf> {
    let mut docs = Vec::new();
    if let Ok(profile) = std::env::var("USERPROFILE") {
        let base = PathBuf::from(profile);
        docs.push(base.join("Documents"));
        docs.push(base.join("OneDrive").join("Documents"));
    }
    if let Ok(onedrive) = std::env::var("OneDrive") {
        docs.push(PathBuf::from(onedrive).join("Documents"));
    }
    docs
}

pub fn detect_default_paths_sync() -> DetectedPaths {
    let game_path = detect_game_path_on_machine();
    let doc_roots = detect_documents_candidates();

    let mut setups_path = None;
    let mut telemetry_path = None;

    for doc_dir in &doc_roots {
        let ac_docs = doc_dir.join("Assetto Corsa");
        if setups_path.is_none() {
            let candidate = ac_docs.join("setups");
            if candidate.is_dir() {
                setups_path = Some(candidate.to_string_lossy().into_owned());
            }
        }
        if telemetry_path.is_none() {
            let candidate = ac_docs
                .join("apps")
                .join("telemetrick")
                .join("exported");
            if candidate.is_dir() {
                telemetry_path = Some(candidate.to_string_lossy().into_owned());
            }
        }
    }

    DetectedPaths {
        game_path,
        setups_path,
        telemetry_path,
    }
}

#[tauri::command]
pub async fn detect_default_paths() -> Result<DetectedPaths, String> {
    tauri::async_runtime::spawn_blocking(detect_default_paths_sync)
        .await
        .map_err(|e| format!("Falha ao detectar pastas automaticamente: {}", e))
}

#[tauri::command]
pub async fn validate_paths(
    game_path: String,
    setups_path: String,
    telemetry_path: String,
) -> Result<PathValidation, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let game_trimmed = game_path.trim();
        let setups_trimmed = setups_path.trim();
        let telemetry_trimmed = telemetry_path.trim();

        let game = PathBuf::from(game_trimmed);
        let setups = PathBuf::from(setups_trimmed);
        let telemetry = PathBuf::from(telemetry_trimmed);

        PathValidation {
            game_exists: !game_trimmed.is_empty() && game.is_dir(),
            cars_dir_exists: !game_trimmed.is_empty() && game.join("content").join("cars").is_dir(),
            tracks_dir_exists: !game_trimmed.is_empty()
                && game.join("content").join("tracks").is_dir(),
            setups_exists: !setups_trimmed.is_empty() && setups.is_dir(),
            telemetry_exists: !telemetry_trimmed.is_empty() && telemetry.is_dir(),
        }
    })
    .await
    .map_err(|e| format!("Falha ao validar caminhos: {}", e))
}

#[tauri::command]
pub async fn list_cars(game_path: String) -> Result<Vec<CarSummaryPayload>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let cars_dir = PathBuf::from(&game_path).join("content").join("cars");
        if !cars_dir.is_dir() {
            return Err(format!(
                "Pasta de carros não encontrada: {}",
                cars_dir.display()
            ));
        }

        let entries = fs::read_dir(&cars_dir)
            .map_err(|e| format!("Falha ao ler pasta de carros: {}", e))?;

        let mut cars = Vec::new();
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let Some(id) = entry.file_name().to_str().map(|s| s.to_string()) else {
                continue;
            };

            let ui_json_path = path.join("ui").join("ui_car.json");
            let parsed = read_text_lossy(&ui_json_path).and_then(|raw| parse_lenient_json(&raw));
            let has_open_data = path.join("data").join("setup.ini").is_file();
            let has_data_acd = path.join("data.acd").is_file();

            let (name, brand, car_class, tags, specs, year) = if let Some(val) = parsed {
                let name = json_str(&val, "name").unwrap_or_else(|| id.clone());
                let brand = json_str(&val, "brand").unwrap_or_else(|| "Mod".to_string());
                let car_class = json_str(&val, "class").unwrap_or_else(|| "street".to_string());
                let tags = val
                    .get("tags")
                    .and_then(|v| v.as_array())
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|item| item.as_str().map(|s| s.to_string()))
                            .collect::<Vec<_>>()
                    })
                    .unwrap_or_default();
                let specs = val
                    .get("specs")
                    .map(|s| CarSpecsPayload {
                        bhp: json_str(s, "bhp"),
                        torque: json_str(s, "torque"),
                        weight: json_str(s, "weight"),
                        topspeed: json_str(s, "topspeed"),
                        acceleration: json_str(s, "acceleration"),
                        pwratio: json_str(s, "pwratio"),
                    })
                    .unwrap_or_default();
                let year = val
                    .get("year")
                    .and_then(|v| {
                        v.as_u64()
                            .or_else(|| v.as_str().and_then(|s| s.parse::<u64>().ok()))
                    })
                    .filter(|&y| y > 1900 && y < 2100)
                    .map(|y| y as u32);
                (name, brand, car_class, tags, specs, year)
            } else {
                (
                    id.clone(),
                    "Mod".to_string(),
                    "street".to_string(),
                    Vec::new(),
                    CarSpecsPayload::default(),
                    None,
                )
            };

            cars.push(CarSummaryPayload {
                id,
                name,
                brand,
                car_class,
                tags,
                specs,
                has_open_data,
                has_data_acd,
                year,
            });
        }

        cars.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
        Ok(cars)
    })
    .await
    .map_err(|e| format!("Falha ao listar carros: {}", e))?
}

#[tauri::command]
pub async fn list_tracks(game_path: String) -> Result<Vec<TrackSummaryPayload>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let tracks_dir = PathBuf::from(&game_path).join("content").join("tracks");
        if !tracks_dir.is_dir() {
            return Err(format!(
                "Pasta de pistas não encontrada: {}",
                tracks_dir.display()
            ));
        }

        let entries = fs::read_dir(&tracks_dir)
            .map_err(|e| format!("Falha ao ler pasta de pistas: {}", e))?;

        let mut tracks = Vec::new();
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_dir() {
                continue;
            }
            let Some(id) = entry.file_name().to_str().map(|s| s.to_string()) else {
                continue;
            };

            let ui_dir = path.join("ui");
            let root_parsed =
                read_text_lossy(&ui_dir.join("ui_track.json")).and_then(|raw| parse_lenient_json(&raw));
            let mut layouts = Vec::new();

            if ui_dir.is_dir() {
                if let Ok(sub_entries) = fs::read_dir(&ui_dir) {
                    for sub in sub_entries.flatten() {
                        let sub_path = sub.path();
                        if !sub_path.is_dir() {
                            continue;
                        }
                        let Some(layout_id) = sub.file_name().to_str().map(|s| s.to_string()) else {
                            continue;
                        };
                        let layout_path = sub_path.join("ui_track.json");
                        if !layout_path.is_file() {
                            continue;
                        }
                        let parsed =
                            read_text_lossy(&layout_path).and_then(|raw| parse_lenient_json(&raw));
                        let (l_name, l_length, l_pitboxes) = if let Some(val) = parsed {
                            (
                                json_str(&val, "name").unwrap_or_else(|| layout_id.clone()),
                                json_str(&val, "length"),
                                json_str_or_num(&val, "pitboxes"),
                            )
                        } else {
                            (layout_id.clone(), None, None)
                        };
                        layouts.push(TrackLayoutPayload {
                            id: layout_id,
                            name: l_name,
                            length: l_length,
                            pitboxes: l_pitboxes,
                        });
                    }
                }
            }

            layouts.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));

            let fallback_name = layouts
                .first()
                .map(|l| l.name.clone())
                .unwrap_or_else(|| id.clone());
            let fallback_length = layouts.first().and_then(|l| l.length.clone());

            let (name, country, city, length) = if let Some(val) = root_parsed {
                (
                    json_str(&val, "name").unwrap_or(fallback_name),
                    json_str(&val, "country"),
                    json_str(&val, "city"),
                    json_str(&val, "length").or(fallback_length),
                )
            } else {
                (fallback_name, None, None, fallback_length)
            };

            tracks.push(TrackSummaryPayload {
                id,
                name,
                country,
                city,
                length,
                layouts,
            });
        }

        tracks.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
        Ok(tracks)
    })
    .await
    .map_err(|e| format!("Falha ao listar pistas: {}", e))?
}

#[tauri::command]
pub async fn read_car_data_files(
    game_path: String,
    car_id: String,
) -> Result<RawCarDataFiles, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let safe_car_id = validate_single_segment(&car_id, "carId")?;
        let car_dir = PathBuf::from(&game_path)
            .join("content")
            .join("cars")
            .join(&safe_car_id);
        let data_dir = car_dir.join("data");
        let ui_car_json = read_text_lossy(&car_dir.join("ui").join("ui_car.json"));

        if !data_dir.is_dir() {
            return Ok(RawCarDataFiles {
                setup_ini: None,
                final_rto: None,
                tyres_ini: None,
                ui_car_json,
            });
        }

        Ok(RawCarDataFiles {
            setup_ini: read_text_lossy(&data_dir.join("setup.ini")),
            final_rto: read_text_lossy(&data_dir.join("final.rto")),
            tyres_ini: read_text_lossy(&data_dir.join("tyres.ini")),
            ui_car_json,
        })
    })
    .await
    .map_err(|e| format!("Falha ao ler dados do carro: {}", e))?
}

#[tauri::command]
pub async fn list_setups(
    setups_path: String,
    car_id: String,
) -> Result<Vec<SetupFileEntry>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let safe_car_id = validate_single_segment(&car_id, "carId")?;
        let car_setups_dir = PathBuf::from(&setups_path).join(&safe_car_id);

        if !car_setups_dir.is_dir() {
            return Ok(Vec::new());
        }

        let mut result = Vec::new();
        let folders = fs::read_dir(&car_setups_dir)
            .map_err(|e| format!("Falha ao ler setups do carro: {}", e))?;

        for folder_entry in folders.flatten() {
            let folder_path = folder_entry.path();
            if !folder_path.is_dir() {
                continue;
            }
            let Some(folder_name) = folder_entry.file_name().to_str().map(|s| s.to_string()) else {
                continue;
            };
            if folder_name == "_backups" {
                continue;
            }

            let Ok(files) = fs::read_dir(&folder_path) else {
                continue;
            };

            for file_entry in files.flatten() {
                let file_path = file_entry.path();
                if !file_path.is_file() {
                    continue;
                }
                let Some(file_name) = file_entry.file_name().to_str().map(|s| s.to_string()) else {
                    continue;
                };
                if !file_name.to_ascii_lowercase().ends_with(".ini") {
                    continue;
                }

                let stem = file_path
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or(&file_name)
                    .to_string();

                let id = format!("{}/{}", folder_name, file_name);
                result.push(SetupFileEntry {
                    id,
                    name: stem,
                    file_name,
                    is_generic: folder_name.eq_ignore_ascii_case("generic"),
                    folder: folder_name.clone(),
                    full_path: file_path.to_string_lossy().into_owned(),
                    modified_at_ms: modified_ms(&file_path),
                });
            }
        }

        result.sort_by(|a, b| {
            b.modified_at_ms
                .cmp(&a.modified_at_ms)
                .then_with(|| a.file_name.to_lowercase().cmp(&b.file_name.to_lowercase()))
        });

        Ok(result)
    })
    .await
    .map_err(|e| format!("Falha ao listar setups: {}", e))?
}

#[tauri::command]
pub async fn read_setup_file(
    setups_path: String,
    car_id: String,
    folder: String,
    file_name: String,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let safe_car_id = validate_single_segment(&car_id, "carId")?;
        let safe_folder = validate_single_segment(&folder, "folder")?;
        let safe_file = validate_single_segment(&file_name, "fileName")?;

        let target = PathBuf::from(&setups_path)
            .join(&safe_car_id)
            .join(&safe_folder)
            .join(&safe_file);

        read_text_lossy(&target).ok_or_else(|| {
            format!(
                "Não foi possível ler o arquivo de setup: {}",
                target.display()
            )
        })
    })
    .await
    .map_err(|e| format!("Falha ao ler arquivo de setup: {}", e))?
}

pub fn save_setup_file_sync(payload: SaveSetupPayload) -> Result<SaveSetupResponse, String> {
    let setups_root = PathBuf::from(&payload.setups_path);
    if !setups_root.is_dir() {
        return Err(format!(
            "A pasta base de setups configurada não existe: {}",
            setups_root.display()
        ));
    }

    let safe_car_id = validate_single_segment(&payload.car_id, "carId")?;
    let safe_folder = validate_single_segment(&payload.target_folder, "targetFolder")?;
    let raw_file_name = validate_single_segment(&payload.file_name, "fileName")?;
    let final_file_name = ensure_ini_extension(&raw_file_name);

    let target_dir = setups_root.join(&safe_car_id).join(&safe_folder);
    let target_path = target_dir.join(&final_file_name);

    if target_path.exists() && !payload.overwrite {
        return Ok(SaveSetupResponse {
            status: "already_exists".to_string(),
            full_path: target_path.to_string_lossy().into_owned(),
            backup_path: None,
        });
    }

    let mut backup_path: Option<String> = None;
    if target_path.exists() && payload.overwrite {
        let timestamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let backup_dir = setups_root
            .join(&safe_car_id)
            .join("_backups")
            .join(&safe_folder);
        fs::create_dir_all(&backup_dir)
            .map_err(|e| format!("Falha ao criar pasta de backup: {}", e))?;
        let backup_file = backup_dir.join(format!("{}.{}.bak", final_file_name, timestamp));
        fs::copy(&target_path, &backup_file)
            .map_err(|e| format!("Falha ao salvar backup antes de sobrescrever: {}", e))?;
        backup_path = Some(backup_file.to_string_lossy().into_owned());
    }

    fs::create_dir_all(&target_dir)
        .map_err(|e| format!("Falha ao criar pasta de destino do setup: {}", e))?;
    fs::write(&target_path, payload.content.as_bytes())
        .map_err(|e| format!("Falha ao gravar arquivo de setup: {}", e))?;

    Ok(SaveSetupResponse {
        status: "saved".to_string(),
        full_path: target_path.to_string_lossy().into_owned(),
        backup_path,
    })
}

#[tauri::command]
pub async fn save_setup_file(payload: SaveSetupPayload) -> Result<SaveSetupResponse, String> {
    tauri::async_runtime::spawn_blocking(move || save_setup_file_sync(payload))
        .await
        .map_err(|e| format!("Falha ao gravar setup: {}", e))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    fn make_temp_setups_dir(label: &str) -> PathBuf {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("ac_setup_lab_test_{}_{}", label, nanos));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn save_setup_never_overwrites_silently_and_backs_up_on_confirm() {
        let root = make_temp_setups_dir("overwrite");
        let root_str = root.to_string_lossy().into_owned();

        let first = save_setup_file_sync(SaveSetupPayload {
            setups_path: root_str.clone(),
            car_id: "bw_silvia_ps13_meihan_spec".into(),
            target_folder: "meihan_2020".into(),
            file_name: "teste_pressao".into(),
            content: "[PRESSURE_LR]\nVALUE=22\n".into(),
            overwrite: false,
        })
        .unwrap();
        assert_eq!(first.status, "saved");
        assert!(Path::new(&first.full_path).is_file());

        let conflict = save_setup_file_sync(SaveSetupPayload {
            setups_path: root_str.clone(),
            car_id: "bw_silvia_ps13_meihan_spec".into(),
            target_folder: "meihan_2020".into(),
            file_name: "teste_pressao.ini".into(),
            content: "[PRESSURE_LR]\nVALUE=25\n".into(),
            overwrite: false,
        })
        .unwrap();
        assert_eq!(conflict.status, "already_exists");
        assert_eq!(
            fs::read_to_string(&first.full_path).unwrap(),
            "[PRESSURE_LR]\nVALUE=22\n"
        );

        let overwritten = save_setup_file_sync(SaveSetupPayload {
            setups_path: root_str,
            car_id: "bw_silvia_ps13_meihan_spec".into(),
            target_folder: "meihan_2020".into(),
            file_name: "teste_pressao.ini".into(),
            content: "[PRESSURE_LR]\nVALUE=25\n".into(),
            overwrite: true,
        })
        .unwrap();
        assert_eq!(overwritten.status, "saved");
        let backup = overwritten.backup_path.expect("esperava caminho de backup");
        assert_eq!(fs::read_to_string(&backup).unwrap(), "[PRESSURE_LR]\nVALUE=22\n");
        assert_eq!(
            fs::read_to_string(&overwritten.full_path).unwrap(),
            "[PRESSURE_LR]\nVALUE=25\n"
        );

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn save_setup_rejects_path_traversal() {
        let root = make_temp_setups_dir("traversal");
        let result = save_setup_file_sync(SaveSetupPayload {
            setups_path: root.to_string_lossy().into_owned(),
            car_id: "..\\evil".into(),
            target_folder: "generic".into(),
            file_name: "test.ini".into(),
            content: "".into(),
            overwrite: false,
        });
        assert!(result.is_err());
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn lenient_json_parses_dirty_mod_metadata() {
        let dirty = "\u{FEFF}{\"name\": \"Mod\nDrift\", \"tags\": [\"drift\",],}";
        let parsed = parse_lenient_json(dirty).expect("deveria parsear JSON sujo");
        assert_eq!(parsed.get("name").and_then(|v| v.as_str()), Some("Mod\nDrift"));
    }

    #[test]
    fn parses_steam_library_folders_vdf() {
        let vdf = r#"
"libraryfolders"
{
	"0"
	{
		"path"		"C:\\Program Files (x86)\\Steam"
	}
	"1"
	{
		"path"		"D:\\Games\\SteamLibrary"
	}
}
"#;
        let paths = parse_steam_library_paths(vdf);
        assert_eq!(paths.len(), 2);
        assert_eq!(paths[0], PathBuf::from("C:\\Program Files (x86)\\Steam"));
        assert_eq!(paths[1], PathBuf::from("D:\\Games\\SteamLibrary"));
    }
}
