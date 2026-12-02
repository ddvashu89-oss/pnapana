'use client';
import { useEffect, useSyncExternalStore } from 'react';
import { subscribeWeather, getWeatherSnapshot, getServerWeatherSnapshot, initializeWeather, refreshWeather, useDeviceWeatherLocation, chooseWeatherLocation, clearWeatherLocation } from '@/lib/weatherStore';
export type { Weather, WeatherLocation } from '@/lib/weatherStore';
export { describeWeather } from '@/lib/weatherStore';
export function useWeather() {
  const state = useSyncExternalStore(subscribeWeather, getWeatherSnapshot, getServerWeatherSnapshot);
  useEffect(() => { initializeWeather(); }, []);
  return { ...state, refresh: refreshWeather, refreshDeviceLocation: useDeviceWeatherLocation, chooseLocation: chooseWeatherLocation, clearSavedLocation: clearWeatherLocation };
}
