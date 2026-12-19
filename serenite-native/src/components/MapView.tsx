// Carte OpenStreetMap (Leaflet) dans une WebView : aucune clé Google/Apple nécessaire.
import React, { useEffect, useMemo, useRef } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';

// Les types de react-native-webview ne suivent pas encore ceux de React 19.3.
const WebViewC = WebView as unknown as React.ComponentType<any>;

export type MapMarker = {
  id: string;
  lat: number;
  lng: number;
  color: string;
  label?: string;
  emoji?: string;
};

type Props = {
  center: { lat: number; lng: number } | null;
  me?: { lat: number; lng: number } | null;
  markers?: MapMarker[];
  path?: [number, number][];
  zoom?: number;
  style?: StyleProp<ViewStyle>;
  onMarkerPress?: (id: string) => void;
};

const HTML = `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%;background:#E3F0F5}
.pin{display:flex;align-items:center;justify-content:center;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);font-size:14px}
.me{width:18px;height:18px;border-radius:50%;background:#1B6C8C;border:3px solid #fff;box-shadow:0 0 0 6px rgba(27,108,140,.25)}
.leaflet-popup-content{font:14px -apple-system,Roboto,sans-serif}</style>
</head><body><div id="m"></div><script>
var map=L.map('m',{zoomControl:false,attributionControl:true}).setView([48.8566,2.3522],14);
L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',{maxZoom:19,subdomains:'abcd',attribution:'© OpenStreetMap © CARTO'}).addTo(map);
var layer=L.layerGroup().addTo(map),meM=null,line=null,first=true;
function send(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o))}
window.update=function(s){
  layer.clearLayers();
  (s.markers||[]).forEach(function(k){
    var ic=L.divIcon({className:'',html:'<div class="pin" style="width:28px;height:28px;background:'+k.color+'">'+(k.emoji||'')+'</div>',iconSize:[28,28],iconAnchor:[14,14]});
    var mk=L.marker([k.lat,k.lng],{icon:ic}).addTo(layer);
    if(k.label){mk.bindPopup(k.label)}
    mk.on('click',function(){send({type:'marker',id:k.id})});
  });
  if(line){map.removeLayer(line);line=null}
  if(s.path&&s.path.length>1){line=L.polyline(s.path,{color:'#1B6C8C',weight:4,opacity:.8}).addTo(map)}
  if(s.me){var ll=[s.me.lat,s.me.lng];if(meM){meM.setLatLng(ll)}else{meM=L.marker(ll,{icon:L.divIcon({className:'',html:'<div class="me"></div>',iconSize:[18,18],iconAnchor:[9,9]})}).addTo(map)}}
  if(s.center&&(first||s.recenter)){map.setView([s.center.lat,s.center.lng],s.zoom||15);first=false}
};
send({type:'ready'});
</script></body></html>`;

export default function MapView({ center, me, markers = [], path = [], zoom, style, onMarkerPress }: Props) {
  const ref = useRef<WebView>(null);
  const ready = useRef(false);
  const state = useMemo(() => ({ center, me, markers, path, zoom }), [center, me, markers, path, zoom]);
  const lastCenter = useRef<string>('');

  const push = () => {
    if (!ready.current) return;
    const key = state.center ? `${state.center.lat.toFixed(5)},${state.center.lng.toFixed(5)}` : '';
    const recenter = key !== lastCenter.current;
    lastCenter.current = key;
    ref.current?.injectJavaScript(`window.update(${JSON.stringify({ ...state, recenter })});true;`);
  };

  useEffect(push, [state]);

  return (
    <WebViewC
      ref={ref}
      style={style}
      originWhitelist={['*']}
      source={{ html: HTML }}
      javaScriptEnabled
      scrollEnabled={false}
      onMessage={(e: { nativeEvent: { data: string } }) => {
        try {
          const msg = JSON.parse(e.nativeEvent.data);
          if (msg.type === 'ready') {
            ready.current = true;
            push();
          } else if (msg.type === 'marker') onMarkerPress?.(msg.id);
        } catch {}
      }}
    />
  );
}
