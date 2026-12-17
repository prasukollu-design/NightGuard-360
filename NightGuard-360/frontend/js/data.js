/**
 * NightGuard-360 — Shared Datasets, Hardware Component Specs, and Vehicle Profiles
 * Works 100% standalone in browser and syncs with FastAPI backend when running.
 */

window.NIGHTGUARD_DATA = {
  vehicleProfiles: {
    car: {
      id: "car",
      name: "Passenger Car",
      subtitle: "Urban / Delhi Smog Commute",
      speedKmh: 60,
      warningDistM: 45,
      criticalDistM: 22,
      radarRangeM: 80,
      powerSupply: "12V Cigarette Lighter / USB-C PD",
      corridorDefault: "delhi_smog",
      badge: "RETROFIT WINDSHIELD KIT"
    },
    truck: {
      id: "truck",
      name: "Heavy Truck / Lorry",
      subtitle: "NH-44 Night Highway Freight",
      speedKmh: 75,
      warningDistM: 110,
      criticalDistM: 55,
      radarRangeM: 160,
      powerSupply: "24V Cabin Auxiliary Socket / USB-C",
      corridorDefault: "hyderabad_nh44",
      badge: "COMMERCIAL FLEET KIT"
    },
    train: {
      id: "train",
      name: "Vande Bharat Express",
      subtitle: "High-Speed Dense Fog Rail Corridor",
      speedKmh: 140,
      warningDistM: 850,
      criticalDistM: 450,
      radarRangeM: 1200,
      powerSupply: "110V DC Loco Auxiliary Rail Interface",
      corridorDefault: "vande_bharat_rail",
      badge: "LOCOMOTIVE NOSE-MOUNT POD"
    }
  },

  hardwareComponents: {
    mount: {
      title: "Plug-and-Play Windshield Mount & Swivel",
      category: "Zero-Modification Retrofit",
      costINR: "₹450",
      spec: "3M VHB heat-resistant adhesive + 360° ball-joint lock. Fits any existing car, truck, or locomotive windshield in under 2 minutes — no OEM vehicle replacement needed.",
      role: "Mechanical retrofit attachment & vibration dampening."
    },
    chassis: {
      title: "Anodized Aluminum Thermal-Fin Enclosure",
      category: "Rugged Automotive Body",
      costINR: "₹1,100",
      spec: "IP65-rated CNC matte-black housing with passive top heat-sink fins engineered for 55°C Indian summer dashboards.",
      role: "Shields sensitive optics & dissipates NPU/radar heat."
    },
    rgb_cam: {
      title: "Sony STARVIS-2 Wide-Angle RGB Camera",
      category: "Primary Optical Sensor",
      costINR: "₹1,850",
      spec: "140° FOV, 1080p 60fps HDR optical sensor. Continuously feeds luminance, glare-spike, and fog-contrast metrics to the Auto-Switch Engine.",
      role: "Day/lit-road recording + low-visibility trigger."
    },
    thermal_cam: {
      title: "LWIR Microbolometer Thermal Imager (8–14 µm)",
      category: "Darkness & Glare Piercing Sensor",
      costINR: "₹6,500 (Fleet Tier) / NIR-CMOS ₹1,400 (Entry)",
      spec: "Germanium optical lens detects body heat signatures (35°C–40°C) in pitch darkness and blinding oncoming high-beam glare where RGB cameras fail.",
      role: "Instant detection of pedestrians, cyclists, and stray cattle."
    },
    radar_module: {
      title: "77 GHz mmWave FMCW Planar Radar Array",
      category: "Smog & Fog Penetrating Sensor",
      costINR: "₹3,200",
      spec: "All-weather millimeter-wave patch antenna array penetrating thick Delhi smog and winter rail fog up to 160m (road) / 1.2km (rail variant) with ±0.2m range & Doppler speed accuracy.",
      role: "Exact obstacle distance & Time-to-Collision (TTC) calculation."
    },
    npu_board: {
      title: "Edge AI NPU + Supercapacitor + GPS/LTE Board",
      category: "Offline-First Fusion Compute",
      costINR: "₹2,900",
      spec: "Runs YOLOv8-Nano + sensor fusion 100% offline (<25ms latency) with lithium-free supercapacitor (blast-safe in Indian heat) and async GPS telemetry sync.",
      role: "Real-time hazard fusion & crowd-sourced risk map pinging."
    },
    alert_bar: {
      title: "Cabin Caution LED Bar & Dual-Tone Piezo Alarm",
      category: "Driver Human-Machine Interface (HMI)",
      costINR: "₹380",
      spec: "High-contrast directional amber/red LED strip + 88 dB cabin caution buzzer tuned to braking distance so drivers react before visual contact.",
      role: "Immediate visual & audible collision alert."
    },
    power_cable: {
      title: "Plug-and-Play 12V/24V USB-C Power Harness",
      category: "Universal Vehicle Power",
      costINR: "₹280",
      spec: "Plugs straight into existing car 12V socket, truck 24V port, or OBD-II power tap. Zero wire-cutting, zero warranty voiding.",
      role: "Instant power supply on any existing vehicle."
    }
  },

  corridors: {
    hyderabad_nh44: {
      id: "hyderabad_nh44",
      name: "Hyderabad — NH-44 & Outer Ring Road Night Corridor",
      mode: "truck",
      center: [17.4485, 78.3908],
      zoom: 12,
      fastest_route: {
        name: "NH-44 Express Direct (Unlit Bypass Stretch)",
        eta_min: 34,
        distance_km: 28.4,
        safety_score: 41,
        hazards_count: 6,
        coords: [
          [17.3850, 78.3420],
          [17.4120, 78.3610],
          [17.4390, 78.3780],
          [17.4680, 78.3990],
          [17.4980, 78.4210],
          [17.5260, 78.4450]
        ]
      },
      safest_route: {
        name: "ORR Lit Service Corridor + Smart Beacon Route",
        eta_min: 39,
        distance_km: 31.2,
        safety_score: 92,
        hazards_count: 1,
        coords: [
          [17.3850, 78.3420],
          [17.3980, 78.3820],
          [17.4250, 78.4190],
          [17.4590, 78.4420],
          [17.4940, 78.4510],
          [17.5260, 78.4450]
        ]
      },
      hazards: [
        { id: "HZ-101", lat: 17.4120, lng: 78.3610, type: "High-Beam Glare", severity: "Critical", visibility_score: 24, sensor_mode: "THERMAL + RADAR", vehicle: "Heavy Truck", reports: 19, note: "Zero median glare barrier; blinding oncoming highway traffic.", fix: "Install anti-glare median louvers & reflective cat-eyes" },
        { id: "HZ-102", lat: 17.4390, lng: 78.3780, type: "Stray Cattle / Pedestrian", severity: "Critical", visibility_score: 18, sensor_mode: "THERMAL + RADAR", vehicle: "Passenger Car", reports: 14, note: "Frequent unmarked village crossing with dead streetlamps.", fix: "Restore 12 LED streetlamps + thermal pedestrian beacon" },
        { id: "HZ-103", lat: 17.4680, lng: 78.3990, type: "Poor Street Lighting", severity: "High", visibility_score: 31, sensor_mode: "THERMAL", vehicle: "Heavy Truck", reports: 23, note: "1.8 km pitch-dark curve near industrial exit.", fix: "Deploy solar high-mast lighting & rumble strips" },
        { id: "HZ-104", lat: 17.4980, lng: 78.4210, type: "Unmarked Road Obstacle", severity: "High", visibility_score: 29, sensor_mode: "RADAR", vehicle: "Heavy Truck", reports: 11, note: "Parked unlit lorries on highway shoulder.", fix: "Designate illuminated lay-by & hazard reflectors" },
        { id: "HZ-105", lat: 17.4250, lng: 78.4190, type: "Moderate Haze", severity: "Medium", visibility_score: 68, sensor_mode: "RGB + ASSIST", vehicle: "Passenger Car", reports: 4, note: "Light mist near lake bridge after midnight.", fix: "Routine reflector cleaning" }
      ]
    },
    delhi_smog: {
      id: "delhi_smog",
      name: "Delhi-NCR — Severe Winter Smog & Fog Belt",
      mode: "car",
      center: [28.5800, 77.2600],
      zoom: 12,
      fastest_route: {
        name: "Ring Road — Yamuna Fog Pocket",
        eta_min: 29,
        distance_km: 19.6,
        safety_score: 33,
        hazards_count: 5,
        coords: [
          [28.5320, 77.2050],
          [28.5560, 77.2320],
          [28.5810, 77.2580],
          [28.6090, 77.2810],
          [28.6340, 77.3040]
        ]
      },
      safest_route: {
        name: "Elevated Arterial Corridor (Smart Fog Beacons)",
        eta_min: 35,
        distance_km: 22.1,
        safety_score: 86,
        hazards_count: 1,
        coords: [
          [28.5320, 77.2050],
          [28.5620, 77.1980],
          [28.5980, 77.2210],
          [28.6250, 77.2590],
          [28.6340, 77.3040]
        ]
      },
      hazards: [
        { id: "HZ-201", lat: 28.5560, lng: 77.2320, type: "Dense Smog (<20m Vis)", severity: "Critical", visibility_score: 14, sensor_mode: "RADAR PRIMARY", vehicle: "Passenger Car", reports: 34, note: "AQI 460+ smog wall; optical cameras blind beyond 12m.", fix: "Activate amber synchronized fog-guide strobes" },
        { id: "HZ-202", lat: 28.5810, lng: 77.2580, type: "Pedestrian / Cyclist in Fog", severity: "Critical", visibility_score: 19, sensor_mode: "THERMAL + RADAR", vehicle: "Passenger Car", reports: 17, note: "Early morning commuters crossing unlit flyover ramp.", fix: "Illuminated crosswalk + thermal warning gantry" },
        { id: "HZ-203", lat: 28.6090, lng: 77.2810, type: "High-Beam Glare + Smog Scatter", severity: "High", visibility_score: 22, sensor_mode: "THERMAL + RADAR", vehicle: "Passenger Car", reports: 21, note: "Backscatter glare from white LED high-beams in thick smog.", fix: "Enforce low-beam yellow fog zone signage" }
      ]
    },
    vande_bharat_rail: {
      id: "vande_bharat_rail",
      name: "Vande Bharat Express — Delhi–Agra Dense Fog Rail Corridor",
      mode: "train",
      center: [27.8200, 77.6500],
      zoom: 9,
      fastest_route: {
        name: "Mainline Track 1 (High-Speed 160 km/h Fog Zone)",
        eta_min: 95,
        distance_km: 188.0,
        safety_score: 48,
        hazards_count: 4,
        coords: [
          [28.5880, 77.2510],
          [28.2500, 77.3800],
          [27.9100, 77.5600],
          [27.5800, 77.7100],
          [27.1950, 78.0080]
        ]
      },
      safest_route: {
        name: "Radar-Guided Fog Speed Profile (Adaptive Block Control)",
        eta_min: 106,
        distance_km: 188.0,
        safety_score: 95,
        hazards_count: 0,
        coords: [
          [28.5880, 77.2510],
          [28.2550, 77.3920],
          [27.9150, 77.5720],
          [27.5850, 77.7220],
          [27.1950, 78.0080]
        ]
      },
      hazards: [
        { id: "HZ-301", lat: 28.2500, lng: 77.3800, type: "Rail Fog Wall (<40m Vis)", severity: "Critical", visibility_score: 11, sensor_mode: "77GHz RADAR + LWIR", vehicle: "Vande Bharat Rail", reports: 28, note: "Zero-visibility agricultural river fog blocking signal sightline.", fix: "Install trackside radar reflector beacons & fog pass relay" },
        { id: "HZ-302", lat: 27.9100, lng: 77.5600, type: "Cattle / Track Intrusion", severity: "Critical", visibility_score: 16, sensor_mode: "LWIR THERMAL + RADAR", vehicle: "Vande Bharat Rail", reports: 15, note: "Unfenced rural track stretch with frequent cattle crossings at night.", fix: "Prioritize perimeter fencing + automated trackside siren" },
        { id: "HZ-303", lat: 27.5800, lng: 77.7100, type: "Unmanned Crossing Vehicle", severity: "High", visibility_score: 25, sensor_mode: "77GHz RADAR", vehicle: "Vande Bharat Rail", reports: 9, note: "Tractor stalling near level crossing during low-visibility mist.", fix: "Deploy automated radar obstruction detector linked to loco cab" }
      ]
    }
  }
};
