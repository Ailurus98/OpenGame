#[tokio::main]
async fn main() -> std::io::Result<()> {
    let port = std::env::var("PORT")
        .ok()
        .and_then(|s| s.parse().ok())
        .unwrap_or(8787);
    let url = opengame::launch(port).await?;
    println!("Private host window: {url}");
    if std::env::args().any(|a| a == "--open") {
        let _ = open::that_detached(&url);
    }
    tokio::signal::ctrl_c().await
}
