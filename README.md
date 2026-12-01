# KemVodnik

Mobilna aplikacija brez internetne povezave za slovenske gasilce in prve posredovalce za hitro iskanje nevarnih snovi (UN, Kemler/HIN, ime snovi) ter pregled nevarnosti, osebne varovalne opreme (OVO), varnostnih razdalj in ukrepov posredovanja na podlagi **ADR 2025** in **ERG 2024**.

## Struktura repozitorija
- `kemvodnik-etl/` — Python ETL cevovod za ekstrakcijo, prevajanje in gradnjo SQLite baze (`db/kemvodnik.db`).
- `kemvodnik-app/` — React Native + Expo aplikacija za Android in iOS z vgrajeno bazo `assets/db/kemvodnik.db`.
