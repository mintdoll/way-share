# WayShare

WayShare — веб-приложение для создания, поиска и просмотра городских маршрутов. Пользователи могут публиковать маршруты с последовательностью точек, отмечать понравившиеся маршруты, добавлять комментарии и подписываться на авторов.

## Технологии

- Клиентская часть: React, TypeScript, Vite.
- Серверная часть: NestJS, TypeORM.
- База данных: PostgreSQL 16.
- Веб-сервер и HTTPS: Nginx.
- Сборка и запуск сервисов: Docker Compose.
- Карты и поиск адресов: JavaScript API Яндекс Карт, Геосаджест и Геокодер.
- Построение линий маршрутов: HeiGIT Directions API.

## Требования

- Git.
- Docker Desktop с Docker Compose.
- OpenSSL для создания локального HTTPS-сертификата.
- Ключ JavaScript API Яндекс Карт.
- Для поиска адресов и построения линий нужны соответствующие ключи внешних сервисов.

## Получение проекта

```powershell
git clone https://github.com/mintdoll/way-share.git
cd way-share
git switch main
git pull --ff-only origin main
```

## Настройка окружения

В корневом каталоге проекта создай файл `.env`:

```dotenv
DB_NAME=wayshare_db
DB_USER=wayshare_user
DB_PASSWORD=замени_на_надёжный_пароль

JWT_ACCESS_SECRET=замени_на_длинный_случайный_секрет
JWT_REFRESH_SECRET=замени_на_другой_длинный_случайный_секрет

COOKIE_SECURE=true
CORS_ORIGINS=https://localhost:8443,https://127.0.0.1:8443

VITE_YANDEX_MAPS_API_KEY=ключ_JavaScript_API_Карт
YANDEX_GEOSUGGEST_API_KEY=ключ_Геосаджеста
YANDEX_GEOCODER_API_KEY=ключ_Геокодера
HEIGIT_API_KEY=ключ_HeiGIT
```

Не публикуй `.env` и не добавляй его в Git. `VITE_YANDEX_MAPS_API_KEY` требуется для отображения карты. Ключи Geosuggest и Geocoder нужны для адресного поиска, а `HEIGIT_API_KEY` — для построения линий маршрутов.

## HTTPS для локального запуска

Создай сертификат и закрытый ключ, которые ожидает Nginx:

```powershell
New-Item -ItemType Directory -Force certs
openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout certs/localhost-key.pem -out certs/localhost.pem -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
```

Самоподписанный сертификат предназначен для локальной разработки. Браузер может показать предупреждение о доверии к нему. Не добавляй сертификат или закрытый ключ в Git.

## Сборка и запуск

Из корневого каталога проекта выполни:

```powershell
docker compose up --build -d
```

Проверить состояние контейнеров:

```powershell
docker compose ps
```

Просмотреть журналы:

```powershell
docker compose logs
```

Приложение доступно по адресу <https://localhost:8443>. Документация API доступна по адресу <https://localhost:8443/api/docs>.

При первом запуске PostgreSQL применяет SQL-скрипты из `way-share-api/sql`. Инициализация выполняется только для нового хранилища базы данных. Данные PostgreSQL сохраняются в Docker-томе `pgdata`; резервные копии создаются в каталоге `backups`.

Для остановки контейнеров выполни:

```powershell
docker compose down
```

Эта команда сохраняет данные базы. Не добавляй `-v`, если не собираешься удалить Docker-том с базой данных.

## Назначение администратора

Сначала создай обычную учётную запись через приложение. Затем в PostgreSQL выполни запрос, подставив её адрес электронной почты:

```sql
UPDATE users
SET role = 'admin'
WHERE LOWER(email) = LOWER('admin@example.com');
```

Учётная запись администратора получает доступ к административной панели `/admin`.

## Структура проекта

- `src/` — клиентское приложение.
- `src/pages/` — страницы приложения.
- `src/components/` — компоненты интерфейса.
- `src/api/` — клиентские запросы к API и картографическим сервисам.
- `way-share-api/src/` — серверное приложение NestJS.
- `way-share-api/sql/` — SQL-скрипты базы данных.
- `docker-compose.yml` — конфигурация сервисов Docker Compose.
- `nginx.conf` — настройка Nginx и HTTPS.