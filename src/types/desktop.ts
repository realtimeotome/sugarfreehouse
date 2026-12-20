export type ViewMode = "main" | "house";

export type WidgetId = "about" | "weather" | "updates" | "music" | "guestbook" | "admin";

export interface WeatherData {
  temperature: number;
  weatherCode: number;
  humidity: number;
  windSpeed: number;
  updatedAt: string;
}
