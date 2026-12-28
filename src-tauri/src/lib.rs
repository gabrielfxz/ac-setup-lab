mod fs_commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            fs_commands::validate_paths,
            fs_commands::detect_default_paths,
            fs_commands::list_cars,
            fs_commands::list_tracks,
            fs_commands::read_car_data_files,
            fs_commands::list_setups,
            fs_commands::read_setup_file,
            fs_commands::save_setup_file,
        ])
        .run(tauri::generate_context!())
        .expect("erro ao iniciar a aplicação AC Setup Lab");
}
