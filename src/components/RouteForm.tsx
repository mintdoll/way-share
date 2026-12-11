import { useState, useEffect } from "react";
import type { ChangeEvent, FormEvent } from "react";
import {
  CATEGORY_LABELS,
  type Route,
  type RouteCategory,
  type RouteFormat,
  type RouteInput,
  type RoutePoint,
  type RouteVisibility,
} from "../types/route";
import { searchAddresses } from "../api/yandexMaps";
import { YandexMapView } from "./YandexMapView";
import { getCurrentUserId } from "../api/auth";
import { RouteImage } from "./RouteImage";

interface RouteFormProps {
  onSubmit: (input: RouteInput) => Promise<void>;
  initialRoute?: Route;
}

interface FormValues {
  title: string;
  category: RouteCategory | "";
  location: string;
  budget: string;
  duration: string;
  description: string;
  format: RouteFormat;
  visibility: RouteVisibility;
}

const INITIAL_VALUES: FormValues = {
  title: "",
  category: "",
  location: "",
  budget: "",
  duration: "",
  description: "",
  format: "friends",
  visibility: "public",
};
function getInitialValues(route?: Route): FormValues {
  if (!route) return INITIAL_VALUES;

  return {
    title: route.title,
    category: route.category,
    location: route.location,
    budget: String(route.budget),
    duration: String(route.duration),
    description: route.description,
    format: route.format,
    visibility: route.visibility,
  };
}
const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const MAX_ROUTE_POINTS = 20;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Не удалось прочитать выбранное изображение."));
      }
    };

    reader.onerror = () => {
      reject(new Error("Ошибка при чтении изображения."));
    };

    reader.readAsDataURL(file);
  });
}

function isRouteCategory(value: string): value is RouteCategory {
  return (
    value === "walk" ||
    value === "food" ||
    value === "culture" ||
    value === "nature"
  );
}

export function RouteForm({ onSubmit, initialRoute }: RouteFormProps) {
  const [values, setValues] = useState<FormValues>(() =>
    getInitialValues(initialRoute),
  );
  const [photoUrl, setPhotoUrl] = useState(initialRoute?.photoUrl ?? "");
  const [photoLoading, setPhotoLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [routePoints, setRoutePoints] = useState<RoutePoint[]>(
  initialRoute?.routePoints ?? [],);
  const [newPointAddress, setNewPointAddress] = useState("");
  const [searchingAddresses, setSearchingAddresses] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<RoutePoint[]>([]);
  const [selectedAddressPoint, setSelectedAddressPoint] =
  useState<RoutePoint | null>(null);
  const [addressSearchError, setAddressSearchError] = useState<string | null>(
  null,);
  useEffect(() => {
  const query = newPointAddress.trim();
  let active = true;

  setAddressSuggestions([]);
  setSelectedAddressPoint(null);
  setAddressSearchError(null);

  if (query.length < 2) {
    setSearchingAddresses(false);
    return;
  }

  const timeoutId = window.setTimeout(() => {
    setSearchingAddresses(true);

    void searchAddresses(query)
      .then((points) => {
        if (!active) {
          return;
        }

        setAddressSuggestions(points);

        if (points.length === 0) {
          setAddressSearchError("Подходящие адреса не найдены.");
        }
      })
      .catch((reason) => {
        if (!active) {
          return;
        }

        setAddressSearchError(
          reason instanceof Error
            ? reason.message
            : "Не удалось выполнить поиск адреса.",
        );
      })
      .finally(() => {
        if (active) {
          setSearchingAddresses(false);
        }
      });
  }, 350);

  return () => {
    active = false;
    window.clearTimeout(timeoutId);
  };
}, [newPointAddress]);

  function update<K extends keyof FormValues>(
    field: K,
    value: FormValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function handleMapPointSelect(point: RoutePoint) {
    if (routePoints.length >= MAX_ROUTE_POINTS) {
      setError(`В маршруте не может быть больше ${MAX_ROUTE_POINTS} точек.`);
      return;
    }

  setRoutePoints((current) => [...current, point]);
  setError(null);
}

function handleAddSelectedAddress() {
  if (!selectedAddressPoint) {
    setError("Сначала выберите адрес из списка.");
    return;
  }

  if (routePoints.length >= MAX_ROUTE_POINTS) {
    setError(`В маршруте не может быть больше ${MAX_ROUTE_POINTS} точек.`);
    return;
  }

  setRoutePoints((current) => [...current, selectedAddressPoint]);
  setSelectedAddressPoint(null);
  setNewPointAddress("");
  setError(null);
}

function moveRoutePoint(index: number, offset: -1 | 1) {
  setRoutePoints((current) => {
    const destination = index + offset;

    if (destination < 0 || destination >= current.length) {
      return current;
    }

    const updated = [...current];
    const [point] = updated.splice(index, 1);

    if (!point) {
      return current;
    }

    updated.splice(destination, 0, point);
    return updated;
  });
}

function removeRoutePoint(index: number) {
  setRoutePoints((current) => current.filter((_, pointIndex) => pointIndex !== index));
}

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];

    setError(null);
    setPhotoUrl("");

    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setError("Выберите изображение в формате JPG, PNG или WebP.");
      event.currentTarget.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError("Изображение должно быть размером не более 2 МБ.");
      return;
    }

    setPhotoLoading(true);

    try {
      const dataUrl = await readImageAsDataUrl(file);
      setPhotoUrl(dataUrl);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось прочитать изображение.",
      );
      event.currentTarget.value = "";
    } finally {
      setPhotoLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentUserId = getCurrentUserId();
    if (currentUserId === null) {
      setError("Войдите в аккаунт, чтобы создать маршрут.");
      return;
    }
    setError(null);

    if (!values.category) {
      setError("Выберите категорию маршрута.");
      return;
    }
    if (!photoUrl) {
        setError("Добавьте фотографию маршрута.");
        return;
    }
    if (routePoints.length < 2) {
      setError("Добавьте минимум две точки: начало и конец маршрута.");
      return;
    }

    setSaving(true);

    try {
      const input: RouteInput = {
        title: values.title.trim(),
        category: values.category,
        location: values.location.trim(),
        budget: Number(values.budget),
        duration: Number(values.duration),
        description: values.description.trim(),
        format: values.format,
        visibility: values.visibility,
        photoUrl,
        coordinates: initialRoute?.coordinates ?? null,
        routePoints,
      };

      await onSubmit(input);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось опубликовать маршрут.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="route-form" onSubmit={handleSubmit}>
      <div className="form-grid">
        <label className="wide">
          Название маршрута
          <input
            type="text"
            value={values.title}
            onChange={(event) => update("title", event.currentTarget.value)}
            minLength={5}
            maxLength={80}
            required
            placeholder="Например, Тихий вечер у Ангары"
          />
        </label>

        <label>
          Район или город маршрута
          <input
            type="text"
            value={values.location}
            onChange={(event) => update("location", event.currentTarget.value)}
            minLength={2}
            maxLength={255}
            required
            placeholder="Например, Нижняя набережная"
          />
        </label>

        <label>
          Категория
          <select
            value={values.category}
            onChange={(event) => {
              const value = event.currentTarget.value;
              update("category", isRouteCategory(value) ? value : "");
            }}
            required
          >
            <option value="">Выберите категорию</option>
            {Object.entries(CATEGORY_LABELS).map(([category, label]) => (
              <option key={category} value={category}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Бюджет, ₽
          <input
            type="number"
            value={values.budget}
            onChange={(event) => update("budget", event.currentTarget.value)}
            min="0"
            max="50000"
            step="1"
            required
          />
        </label>

        <label>
          Длительность, ч
          <input
            type="number"
            value={values.duration}
            onChange={(event) => update("duration", event.currentTarget.value)}
            min="1"
            max="24"
            step="1"
            required
          />
        </label>
      </div>

      <fieldset className="route-points-fieldset">
  <legend>Точки маршрута</legend>

  <p>
    Добавляйте точки по адресу или нажимайте на карте. Первая точка будет
    началом, последняя — концом, а точки между ними — остановками.
  </p>

  <div className="route-point-search">
  <input
    type="search"
    value={newPointAddress}
    onChange={(event) => setNewPointAddress(event.currentTarget.value)}
    placeholder="Например, БГУ, Иркутск"
    aria-label="Адрес новой точки маршрута"
  />

  {searchingAddresses && (
    <p role="status">Ищем подходящие адреса...</p>
  )}

  {addressSearchError && (
    <p role="alert">{addressSearchError}</p>
  )}

  {addressSuggestions.length > 0 && (
    <div className="address-suggestions" aria-label="Найденные адреса">
      {addressSuggestions.map((point, index) => {
        const isSelected =
          selectedAddressPoint?.coordinates.latitude ===
            point.coordinates.latitude &&
          selectedAddressPoint?.coordinates.longitude ===
            point.coordinates.longitude;

        return (
          <button
            className={`address-suggestion${isSelected ? " is-selected" : ""}`}
            type="button"
            key={`${point.coordinates.latitude}-${point.coordinates.longitude}-${index}`}
            aria-pressed={isSelected}
            onClick={() => setSelectedAddressPoint(point)}
          >
            <strong>{point.address}</strong>
            <small>
              {point.coordinates.latitude.toFixed(5)},{" "}
              {point.coordinates.longitude.toFixed(5)}
            </small>
          </button>
        );
      })}
    </div>
  )}

  <button
    className="secondary-button"
    type="button"
    onClick={handleAddSelectedAddress}
    disabled={!selectedAddressPoint || routePoints.length >= MAX_ROUTE_POINTS}
  >
    Добавить выбранную точку
  </button>
</div>

  <p className="muted">
    Или добавьте точку кликом по карте ниже.
  </p>

  <div className="route-point-map">
    <YandexMapView
    routes={[]}
    routePoints={routePoints}
    suggestionPoints={addressSuggestions}
    onMapPointSelect={handleMapPointSelect}
    drawRouteLines
   />
  </div>

  {routePoints.length === 0 ? (
    <p className="muted">Точки маршрута ещё не добавлены.</p>
  ) : (
    <ol className="route-point-list">
      {routePoints.map((point, index) => (
        <li key={`${point.coordinates.latitude}-${point.coordinates.longitude}-${index}`}>
          <div>
            <strong>
              {index === 0
                ? "Начало"
                : index === routePoints.length - 1
                  ? "Конец"
                  : `Остановка ${index}`}
            </strong>
            <span>{point.address}</span>
            <small>
              {point.coordinates.latitude.toFixed(5)},{" "}
              {point.coordinates.longitude.toFixed(5)}
            </small>
          </div>

          <div className="route-point-actions">
            <button
              className="secondary-button"
              type="button"
              onClick={() => moveRoutePoint(index, -1)}
              disabled={index === 0}
              aria-label={`Переместить точку ${index + 1} вверх`}
            >
              ↑
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => moveRoutePoint(index, 1)}
              disabled={index === routePoints.length - 1}
              aria-label={`Переместить точку ${index + 1} вниз`}
            >
              ↓
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => removeRoutePoint(index)}
            >
              Удалить
            </button>
          </div>
        </li>
      ))}
    </ol>
  )}
</fieldset>

      <fieldset>
        <legend>Для кого этот маршрут?</legend>

        <label>
          <input
            type="radio"
            name="format"
            checked={values.format === "solo"}
            onChange={() => update("format", "solo")}
          />
          В одиночестве
        </label>

        <label>
          <input
            type="radio"
            name="format"
            checked={values.format === "friends"}
            onChange={() => update("format", "friends")}
          />
          С друзьями
        </label>

        <label>
          <input
            type="radio"
            name="format"
            checked={values.format === "family"}
            onChange={() => update("format", "family")}
          />
          С семьёй
        </label>
      </fieldset>

      <label>
        Описание
        <textarea
          value={values.description}
          onChange={(event) => update("description", event.currentTarget.value)}
          minLength={20}
          maxLength={500}
          required
          placeholder="Расскажите, куда идти и что посмотреть."
        />
      </label>

      <label>
        Фотография маршрута
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handlePhotoChange}
          required={!photoUrl}
        />
        <span className="muted">
          JPG, PNG или WebP, не более 2 МБ.
        </span>
      </label>

      {photoUrl && (
        <RouteImage
          className="route-form-preview"
          src={photoUrl}
          alt="Предпросмотр фотографии маршрута"
        />
      )}

      <label className="wide">
        Видимость маршрута
        <select
          value={values.visibility}
          onChange={(event) => {
            const visibility = event.currentTarget.value;
            if (
              visibility === "public" ||
              visibility === "followers" ||
              visibility === "private"
            ) {
              update("visibility", visibility);
            }
          }}
        >
          <option value="public">Открытый — виден всем</option>
          <option value="followers">Для подписчиков — виден подписчикам автора</option>
          <option value="private">Личный — виден только мне</option>
        </select>
      </label>

      {error && <p className="form-message" role="alert">{error}</p>}

      <div className="actions">
        <button
          className="primary-button"
          type="submit"
          disabled={saving || photoLoading || searchingAddresses}
        >
          {photoLoading
          ? "Обрабатываем фото..."
          : saving
            ? "Сохраняем..."
            : initialRoute
              ? "Сохранить изменения"
              : "Опубликовать маршрут"}
        </button>
      </div>
    </form>
  );
}