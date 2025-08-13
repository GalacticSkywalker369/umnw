import React, { useRef, useEffect, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import "./style.css";
import SplitText from "./SplitText";
import {computePosition} from 'https://cdn.jsdelivr.net/npm/@floating-ui/dom@1.7.2/+esm';


const handleAnimationComplete = () => {
  console.log('All letters have animated!');
};

// Replace with your token (already set in your original file)
mapboxgl.accessToken =
  "pk.eyJ1Ijoic2t5d2Fsa2VyLTM2OSIsImEiOiJjbWU3OTNlcWwwMXlzMm1xeTFtYjVwdWo2In0.61HS29ojndnEqz0mfFSz5g";

// Predefined locations
const locations = {
  "Subway": [75.56378, 26.842235],
  "Academic Block 1": [75.56393, 26.842395],
  "Academic Block 2": [75.565735, 26.843057],
  "Academic Block 3": [75.564234, 26.844140],
  "Lecture Hall Complex (LHC)": [75.564444, 26.844216],
  "Student Activity Centre (SAC)": [75.564315, 26.842559],
  "Old Mess": [75.565001, 26.842814],
  "SMT. PAI AUDITORIUM": [75.56586, 26.843207],
  "Dr.Ramdas Pai Amphitheatre": [75.565999, 26.848197],
  "LIBRARY (DOM)": [75.565611, 26.840162],
  "ADMINSTRATION BUILDING (DOM)": [75.565689, 26.84178],
  "Grand Staircase": [75.565416, 26.84264],
  "I LOVE MANIPAL": [75.564893, 26.841852],
  "Main Entrance": [75.564113, 26.84264],
  "Sharda Pai Auditorium":[75.565847, 26.843354],
};
locations["LHC"] = locations["Lecture Hall Complex (LHC)"];
locations["lhc"] = locations["Lecture Hall Complex (LHC)"];
locations["Lhc"] = locations["Lecture Hall Complex (LHC)"];
locations["Lecture Hall Complex"] = locations["Lecture Hall Complex (LHC)"];
locations["ab1"] = locations["Academic Block 1"];
locations["AB1"] = locations["Academic Block 1"];
locations["ab2"] = locations["Academic Block 2"];
locations["AB2"] = locations["Academic Block 2"];
locations["AB3"] = locations["Academic Block 3"];
locations["ab3"] = locations["Academic Block 3"];



export default function MapComponent() {

  // New ref for avatar div
  const avatarRef = useRef(null);

  // Floating animation effect
  useEffect(() => {
    const avatar = avatarRef.current;
    if (!avatar) return;

    let start = null;
    const amplitude = 15; // pixels to float up and down
    const period = 2000; // milliseconds for a full cycle
    let animationFrameId;

    function floatAnimation(timestamp) {
      if (!start) start = timestamp;
      const elapsed = timestamp - start;

      const floatY = amplitude * Math.sin((2 * Math.PI * elapsed) / period);
      avatar.style.transform = `translateY(${floatY}px)`;

      animationFrameId = requestAnimationFrame(floatAnimation);
    }

    animationFrameId = requestAnimationFrame(floatAnimation);

    // Cleanup on unmount
    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (avatar) avatar.style.transform = ""; // reset transform
    };
  }, []);
  const mapContainer = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const [userLocation, setUserLocation] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    const fallback = [75.5652, 26.8439]; // campus fallback coords

    function initMap(center) {
      if (!mapContainer.current) return;

      mapRef.current = new mapboxgl.Map({
        container: mapContainer.current,
        style: "mapbox://styles/mapbox/streets-v11",
        center,
        zoom: 17,
        pitch: 45,
        bearing: -17,
        antialias: true,
      });

      // Controls
      mapRef.current.addControl(new mapboxgl.NavigationControl({ showCompass: true }), "top-right");

      mapRef.current.on("load", () => {
        // Add 3D buildings (if the style has a 'building' source-layer)
        try {
          const layers = mapRef.current.getStyle().layers || [];
          let labelLayerId;
          for (let i = 0; i < layers.length; i++) {
            if (layers[i].type === "symbol" && layers[i].layout && layers[i].layout["text-field"]) {
              labelLayerId = layers[i].id;
              break;
            }
          }

          mapRef.current.addLayer(
            {
              id: "3d-buildings",
              source: "composite",
              "source-layer": "building",
              filter: ["==", "extrude", "true"],
              type: "fill-extrusion",
              minzoom: 15,
              paint: {
                "fill-extrusion-color": "#aaa",
                "fill-extrusion-height": ["get", "height"],
                "fill-extrusion-base": ["get", "min_height"],
                "fill-extrusion-opacity": 0.7,
              },
            },
            labelLayerId
          );
        } catch (e) {
          // if 3d layer can't be added, fail silently
          console.warn("3D building layer not added:", e);
        }

        // Add an initial blue marker at user's location
        if (mapRef.current && center) {
          const m = new mapboxgl.Marker({ color: "#1976d2" })
            .setLngLat(center)
            .setPopup(new mapboxgl.Popup({ offset: 25 }).setText("Your location"))
            .addTo(mapRef.current);
          markersRef.current.push(m);
        }
      });

      // Keep map canvas resized when container changes
      const ro = new ResizeObserver(() => mapRef.current && mapRef.current.resize());
      ro.observe(mapContainer.current);
      mapRef.current.__resizeObserver = ro;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const current = [pos.coords.longitude, pos.coords.latitude];
        if (!mounted) return;
        setUserLocation(current);
        initMap(current);
      },
      (err) => {
        // fallback to campus coords
        console.warn("geolocation failed, using fallback:", err);
        if (!mounted) return;
        setUserLocation(fallback);
        initMap(fallback);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );

    return () => {
      mounted = false;
      // cleanup
      if (mapRef.current) {
        try {
          if (mapRef.current.__resizeObserver) mapRef.current.__resizeObserver.disconnect();
        } catch (e) {}
        mapRef.current.remove();
        mapRef.current = null;
      }
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
    };
  }, []);

  // Helper to clear previous route/markers
  const clearRouteAndMarkers = () => {
    if (!mapRef.current) return;
    try {
      if (mapRef.current.getLayer("route-line")) mapRef.current.removeLayer("route-line");
      if (mapRef.current.getSource("route")) mapRef.current.removeSource("route");
    } catch (e) {}

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
  };

  // Draw route (walking by default)
  const handleRoute = async (destinationKey) => {
    if (!userLocation) {
      setError("Waiting for location...");
      return;
    }
    const destCoords = locations[destinationKey];
    if (!destCoords) return;

    setError("");
    clearRouteAndMarkers();

    try {
      const res = await fetch(
        `https://api.mapbox.com/directions/v5/mapbox/walking/${userLocation[0]},${userLocation[1]};${destCoords[0]},${destCoords[1]}?geometries=geojson&overview=full&access_token=${mapboxgl.accessToken}`
      );
      const json = await res.json();
      if (!json.routes || !json.routes.length) {
        setError("No route found.");
        return;
      }

      const route = json.routes[0].geometry;

      // add source + layer
      if (mapRef.current.getSource("route")) {
        mapRef.current.removeLayer("route-line");
        mapRef.current.removeSource("route");
      }

      mapRef.current.addSource("route", {
        type: "geojson",
        data: { type: "Feature", properties: {}, geometry: route },
      });

      mapRef.current.addLayer({
        id: "route-line",
        type: "line",
        source: "route",
        layout: { "line-join": "round", "line-cap": "round" },
        paint: { "line-color": "#ff7e5f", "line-width": 5 },
      });

      // fit to route bounds
      const coords = route.coordinates;
      const bounds = coords.reduce(
        (b, [lng, lat]) => b.extend([lng, lat]),
        new mapboxgl.LngLatBounds(coords[0], coords[0])
      );

      mapRef.current.fitBounds(bounds, { padding: 80, maxZoom: 18 });

      // add markers
      const userM = new mapboxgl.Marker({ color: "#1976d2" })
        .setLngLat(userLocation)
        .setPopup(new mapboxgl.Popup({ offset: 25 }).setText("You"))
        .addTo(mapRef.current);

      const destM = new mapboxgl.Marker({ color: "#d32f2f" })
        .setLngLat(destCoords)
        .setPopup(new mapboxgl.Popup({ offset: 25 }).setText(destinationKey))
        .addTo(mapRef.current);

      markersRef.current.push(userM, destM);
    } catch (e) {
      console.error(e);
      setError("Routing failed. Try again.");
    }
  };

  const handleSearch = (e) => {
    e?.preventDefault();
    const matchedKey = Object.keys(locations).find(
      (k) => k.toLowerCase() === searchTerm.trim().toLowerCase()
    );
    if (!matchedKey) {
      setError("Location not found. Try: 'Library (DOM)' or 'Subway'.");
      return;
    }
    setError("");
    handleRoute(matchedKey);
  };

  return (
  <div className="map-page-root" style={{ overflowY: "auto" }}>
    {/* Image on top */}
    <div className="fade-image" >
    <img 
      src="/Manipal.jpg"
      alt="Top Banner"
      style={{
        
        height: "1005px",
        objectFit: "cover"
      }}
    />
</div>
<div className="text-overlay">
    <SplitText
  text="Never Get Lost on"
  className="text-2xl font-semibold text-center"
  delay={50}
  duration={0.2}
  ease="power3.out"
  splitType="chars"
  from={{ opacity: 0, y: 40 }}
  to={{ opacity: 1, y: 0 }}
  threshold={0.1}
  rootMargin="-100px"
  textAlign="center"
  onLetterAnimationComplete={handleAnimationComplete}
/></div>
<div className="text-overlay1">
    <SplitText
  text="Campus"
  className="text-2xl font-semibold text-center"
  delay={120}
  duration={0.5}
  ease="power3.out"
  splitType="chars"
  from={{ opacity: 0, y: 40 }}
  to={{ opacity: 1, y: 0 }}
  threshold={0.1}
  rootMargin="-100px"
  textAlign="center"
  onLetterAnimationComplete={handleAnimationComplete}
/>
</div>

<div className="text-overlay2">
    <SplitText
  text="Again"
  className="text-2xl font-semibold text-center"
  delay={130}
  duration={0.5}
  ease="power3.out"
  splitType="chars"
  from={{ opacity: 0, y: 40 }}
  to={{ opacity: 1, y: 0 }}
  threshold={0.1}
  rootMargin="-100px"
  textAlign="center"
  onLetterAnimationComplete={handleAnimationComplete}
/>

<div className="text-overlay3">
  <h className="tracking-in-contract-bck-bottom">The smartest way to navigate <br/> your college campus.</h>
</div>
    







<div className="avatar" ref={avatarRef} style={{ width: 150, margin: "0 auto" }}>
  <img
    src="/compass.png"
    alt="Skytsunami"
    style={{ width: "100%", display: "block" }}
  />
</div>




  
</div>

    <header className="map-header">
      <div className="map-header-inner">
        <h1>Campus Navigator</h1>
        <p className="sub">Search a building and get a walking route</p>
      </div>
    </header>

    <main className="map-main">
      <form className="search-bar" onSubmit={handleSearch}>
        <input
          aria-label="search"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search location, e.g. 'LIBRARY (DOM)'"
        />
        <div className="actions">
          <button type="submit">Go</button>
          <button
            type="button"
            onClick={() => {
              setSearchTerm("");
              clearRouteAndMarkers();
            }}
          >
            Clear
          </button>
        </div>
      </form>

      {error && <div className="error">{error}</div>}

      <section className="map-wrap" style={{ height: "60vh" }}>
        <div ref={mapContainer} className="map-canvas" style={{ height: "100%" }} />
      </section>

      <section className="info">
        <h2>About this map</h2>
        <p>
          This page is scrollable — the header + search stay visible while you
          scroll. The map is responsive (uses <code>height: 60vh</code>) and
          shows 3D buildings when available. Routes use Mapbox Directions and
          markers are cleaned up when you request new directions.
        </p>

        {/* filler content to demonstrate scrolling */}
        <div style={{ height: "900px" }}>
          <h3>Helpful tips</h3>
          <ul>
            <li>Try: "Library (DOM)", "Subway", or "Main Entrance"</li>
            <li>Allow location access for best results</li>
            <li>Use the Clear button to remove route & markers</li>
          </ul>
        </div>
      </section>
    </main>
  </div>
);
}

