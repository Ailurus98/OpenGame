fn main() {
    for path in ["dist", "target/rules.js", "catalog.json"] {
        println!("cargo:rerun-if-changed={path}");
    }
}
