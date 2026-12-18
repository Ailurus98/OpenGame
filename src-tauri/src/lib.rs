#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let url = tauri::async_runtime::block_on(opengame::launch(0))?;
            tauri::WebviewWindowBuilder::new(
                app,
                "main",
                tauri::WebviewUrl::External(url.parse()?),
            )
            .title("OpenGame")
            .inner_size(1200., 840.)
            .min_inner_size(360., 560.)
            .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Unable to launch OpenGame");
}
