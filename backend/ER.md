# Модель данных Step by Step

```mermaid
erDiagram
  users ||--o| user_profiles : has
  users ||--o| user_goals : sets
  users ||--o{ user_workouts : records
  users ||--o{ sessions : opens
  users {
    int id PK
    text name
    text email UK
    text salt
    text password_hash
  }
  sessions {
    text token_hash PK
    int user_id FK
    int expires
  }
  user_profiles {
    int user_id PK,FK
    real height_cm
    real weight_kg
    int age
  }
  user_goals {
    int user_id PK,FK
    text title
    int target
  }
  user_workouts {
    int id PK
    int user_id FK
    text title
    int minutes
    text date
  }
```

У пользователя может быть один профиль и одна активная цель. История тренировок и сессии допускают несколько записей. При удалении пользователя SQLite удаляет связанные записи. Дата тренировки хранится в формате YYYY-MM-DD, срок действия сессии — в миллисекундах Unix.
