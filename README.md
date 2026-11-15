# PureFlow — UN SDG 6.3 Freshwater & Pollution Simulation

**PureFlow** is an interactive, browser-based 3D educational simulation built with HTML5, CSS3, and JavaScript (leveraging [Three.js](https://threejs.org/) via CDN). Developed for a university project addressing **United Nations Sustainable Development Goal 6, Target 6.3**:

> *"By 2030, improve water quality by reducing pollution, eliminating dumping and minimizing release of hazardous chemicals and materials, halving the proportion of untreated wastewater and substantially increasing recycling and safe reuse globally."*

---

## 🌟 Key Features

### 1. Left Viewport: 3D River Cross-Section (70% Width)
- **Geological Stratification Cutaway**: Realistic cutaway showing bedrock, sand/gravel aquifer, clay silt, and riverbed contours with boulders and sediment.
- **Dynamic Animated Water Surface**: Sine/cosine undulating wave surface displacement with realistic specular highlights and freshwater refractive index ($n = 1.333$).
- **Photosynthetic Oxygen Bubble System**: Particle system of rising translucent bubbles originating from submerged macrophytes (*Vallisneria*) and benthic substrate. The bubble generation rate directly mirrors dissolved oxygen saturation.
- **Aquatic Indicator Fauna**: Swimming schools of river fish that respond to aquatic health—thriving in clean conditions and dispersing or succumbing in hypoxic/anoxic conditions.
- **Camera Orbit Controls & View Presets**: Full 360° mouse orbit, zoom, and pan controls, plus one-click camera viewpoints:
  - **Cross-Section View**: Comprehensive environmental overview.
  - **Submerged Macro View**: Close-up inspection of benthic weeds, fish, and sediment.
  - **Surface View**: Clear perspective on floating debris and surface oil slicks.
- **Procedural Web Audio Synthesizer**: Generates dynamic water splashes, bubble pops, harmonic chimes, and warning alerts via the Web Audio API without needing external sound files.

---

### 2. Interactive Interventions & Object Animations
Located on the bottom toolbar, users can drop items directly into the river:
1. ⚠️ **Drop Plastic Straw** *(Bad)*:
   - Spawns a 3D red-and-white striped polypropylene straw that tumbles, splashes, and floats permanently on the water surface.
   - **Impact**: Demonstrates non-biodegradability (200–500 year lifespan), microplastic fragmentation ($<5\text{ mm}$), and trophic bioaccumulation.
2. 🌿 **Drop Paper Straw** *(Good)*:
   - Spawns a natural unbleached kraft cellulose straw that hits the water, absorbs moisture, and gradually decomposes and dissolves over seconds.
   - **Impact**: Highlights renewable, non-toxic alternatives that degrade safely without persistent bioaccumulative toxins.
3. ⚠️ **Pour Chemical Cleaner** *(Bad)*:
   - A hazardous detergent bottle tilts and pours an active chemical stream, creating an expanding submerged toxic green plume.
   - **Impact**: Simulates phosphate-driven eutrophication, toxic surfactant shock to fish gills, and drastic oxygen depletion.
4. 🌿 **Pour Eco Cleaner** *(Good)*:
   - An eco-certified bio-enzymatic bottle tilts and dispenses glowing restorative droplets that dissolve contaminants and clarify the water column.
   - **Impact**: Explains the role of green chemistry, probiotic bacteria, and non-ionic plant surfactants.
5. ⚠️ **Pour Cooking Oil** *(Bad)*:
   - An amber oil jug pours a viscous grease stream that expands into an iridescent, hydrophobic surface slick.
   - **Impact**: Illustrates how 1 liter of cooking oil can contaminate up to 1,000,000 liters of freshwater by forming an impermeable barrier that blocks atmospheric gas exchange.
6. 🔄 **Reset River**:
   - Clears all debris, oil slicks, and chemical plumes, returning the ecosystem to its pristine 95% baseline.

---

### 3. Right Viewport: Live Water Health Visualisation (30% Width)
- **Overall Water Quality Index (WQI)**: Animated circular radial progress gauge calculating ecological equilibrium in real-time.
- **Animated Bar Graphs**:
  - **Water Clarity %**: Tracks light penetration and turbidity (NTU).
  - **Plastic Pollution %**: Quantifies synthetic polymers and microplastics.
  - **Ecosystem Health %**: Measures biological vitality and aquatic biodiversity.
- **Real-Time Sensor Telemetry**:
  - **Dissolved $\text{O}_2$ (mg/L)**: Saturated ($>7.0$), Hypoxic ($4.0 - 6.9$), or Anoxic ($<4.0$).
  - **Turbidity (NTU)**: Optical clarity metric.
  - **Anthropogenic Waste Count**: Real-time debris count in the ecosystem.
- **Educational Impact Analysis Card**: Real-world scientific breakdown linking the user's latest choice directly to UN SDG 6.3 mechanisms.
- **Intervention Event Log**: Timeline history logging user actions with color-coded deltas.

---

## 🚀 How to Run

Because PureFlow loads **Three.js** and **FontAwesome** via CDN with zero build steps or npm installations required, you can launch it immediately:

1. Double-click `index.html` to open it directly in Google Chrome, Microsoft Edge, Firefox, or Safari.
2. Alternatively, serve via any static HTTP server:
   ```bash
   # Using VS Code Live Server extension or Python (if available):
   python -m http.server 8000
   ```
3. Open `http://localhost:8000` in your web browser.

---

## 📁 Project Architecture

```
PureFlow_AntiGravity/
├── index.html     # Semantic split-screen layout, 3D viewport canvas, and telemetry panel
├── style.css      # Dark glassmorphism design system, responsive layout, animations
├── app.js         # Three.js 3D scene, procedural physics, bubble simulation, Web Audio, telemetry logic
└── README.md      # Project documentation and scientific context
```
