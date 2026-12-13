'use client';
import 'leaflet/dist/leaflet.css';
import type { Map as LMap, Marker } from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { useApp } from './ui';

type Point = { lat: number; lng: number };
/** Map pin, set by tapping, dragging or the phone's location. The pin goes only to our server. */
export function PlacePicker({ value, start, onChange }: { value: Point | null; start: Point; onChange: (p: Point) => void }) {
  const { t } = useApp(), box = useRef<HTMLDivElement>(null), map = useRef<LMap | null>(null), pin = useRef<Marker | null>(null), cb = useRef(onChange), first = useRef(value);
  const [msg, setMsg] = useState(''); cb.current = onChange;
  const put = useRef<(p: Point, move?: boolean) => void>(() => {});
  useEffect(() => {
    let gone = false;
    import('leaflet').then(L => {
      if (gone || !box.current || map.current) return;
      const s = first.current ?? start, m = map.current = L.map(box.current, { scrollWheelZoom: false }).setView([s.lat, s.lng], first.current ? 15 : 12);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(m);
      const icon = L.divIcon({ className: '', html: '<div class="pin"></div>', iconSize: [26, 26], iconAnchor: [13, 30] });
      put.current = (p, move) => {
        if (pin.current) pin.current.setLatLng([p.lat, p.lng]);
        else { pin.current = L.marker([p.lat, p.lng], { draggable: true, icon, title: 'Pin' }).addTo(m); pin.current.on('dragend', () => { const q = pin.current!.getLatLng().wrap(); cb.current({ lat: q.lat, lng: q.lng }); }); }
        if (move) m.setView([p.lat, p.lng], 16);
      };
      if (first.current) put.current(first.current);
      m.on('click', e => { const q = e.latlng.wrap(); put.current({ lat: q.lat, lng: q.lng }); cb.current({ lat: q.lat, lng: q.lng }); });
    });
    return () => { gone = true; map.current?.remove(); map.current = null; pin.current = null; };
  }, []); // the map is made once
  const locate = () => {
    setMsg(t('Finding you…', 'ढूँढ रहे हैं…'));
    if (!navigator.geolocation) return setMsg(t('Location is not available. Tap the map instead.', 'लोकेशन नहीं मिली। नक्शे पर टैप करें।'));
    navigator.geolocation.getCurrentPosition(g => { const p = { lat: g.coords.latitude, lng: g.coords.longitude }; put.current(p, true); cb.current(p); setMsg(t('Pin placed. Drag it if it is not exact.', 'पिन लग गई। सही न हो तो खिसकाएँ।')); },
      () => setMsg(t('Location is off. Tap the map to place the pin.', 'लोकेशन बंद है। पिन लगाने के लिए नक्शे पर टैप करें।')), { enableHighAccuracy: true, timeout: 10_000 });
  };
  return <div><div className="row"><button type="button" className="btn alt sm" onClick={locate}>{t('Use my location', 'मेरी लोकेशन लें')}</button><span className="hint" role="status">{msg || (value ? t('Pin is set.', 'पिन लगी है।') : t('Or tap the map.', 'या नक्शे पर टैप करें।'))}</span></div><div className="map" ref={box} /></div>;
}
