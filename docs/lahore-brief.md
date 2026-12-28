# Build brief: Lahore, Azadi Chowk

You are a senior Three.js game developer and environment artist. Add Lahore to this existing game as a second city. Islamabad must keep working exactly as it does now.

## 1. What the player sees

1. Log in. The game then asks: **Lahore** or **Islamabad**. Only the chosen city loads.
2. In Lahore the player stands in Greater Iqbal Park, facing Minar-e-Pakistan.
3. Walking, running, driving, first person, minimap and traffic work as in Islamabad. No missions.

## 2. The place

World origin is Minar-e-Pakistan (31.5925 N, 74.3095 E). +x is east, +z is south, units are metres. The map is a 3.4 km square centred on (200, 300). Footprints, roads and flyovers come from OpenStreetMap, never from guesses.

| Landmark | Position (x, z) | Facts to match |
|---|---|---|
| Minar-e-Pakistan | -1, -1 | About 70 m in all: 8 m base, 62 m tower. Five-pointed star platform, two crescent pools, ten petals 9 m high, ribbed concrete shaft tapering upwards, balconies near the top, small steel dome |
| Azadi Chowk | -325, 140 | Elevated roundabout, two and three lanes, with up and down ramps on mapped lines; Metrobus runs elevated on the south side, ordinary roads underneath |
| Badshahi Mosque | 60, 485 | Mapped outline. Four corner minarets of 60 m, 20 m round, red sandstone, three storeys, white cupola. Prayer hall on the west with one large and two smaller white marble domes and 11 arches. Courtyard about 160 m square. Gatehouse on the east, 22 steps |
| Hazuri Bagh Baradari | 219, 455 | White marble pavilion, mapped 21 m square, cusped arches |
| Alamgiri Gate | 298, 443 | Two fluted half-round bastions with lotus bases and domed kiosks, arch between them |
| Lahore Fort | 511, 317 | Walls on the mapped line, Picture Wall, Diwan-i-Aam, Sheesh Mahal, Naulakha |
| Samadhi of Ranjit Singh | 169, 356 | Mapped 20 m square, gilded fluted dome, cupolas |
| Tomb of Allama Iqbal | 173, 510 | Small plain red sandstone block |
| Roshnai Gate | 190, 372 | Gate between the fort and the mosque |
| Wazir Khan Mosque | 1338, 1030 | Mapped domes, four octagonal 33 m minarets, tilework |
| Food Street | 230, 620 | Tall narrow houses, coloured fronts, jharokas, rooftop restaurants facing the mosque |

Where sources disagree, the choice is noted in the code. The base height of the Minar is one such case: 8 m in most sources, 4 m in one newspaper.

## 3. Buildings: a modular kit, not boxes

Why the Islamabad buildings look primitive: each is its footprint pushed up into a box, and its windows are painted on. Lahore must not reuse that.

- **Pieces modelled in Blender**, exported as GLB with bevelled edges, baked ambient occlusion and real depth: recessed windows, frames, sills, shutters, doors, shopfronts with rolling shutters, jharokas on brackets, balconies with iron railings, cornices, parapets, stair rooms, water tanks, air conditioners, satellite dishes, washing lines.
- **An assembler** places the pieces on every real footprint, bay by bay and floor by floor. At least 16 building types for Lahore: old-city brick house, painted Food Street house, jharoka haveli, plain rendered house, stepped narrow house, corner shop house, bazaar with verandas, colonial commercial block, 1970s flats, plaza, glass-front plaza, hotel, warehouse, school, clinic, small mosque.
- **Distance levels:** full pieces close by, a baked flat version far away. The change must not be noticeable at driving speed.
- **Enterable buildings:** real rooms with floors, stairs, furniture and collision. First: Badshahi prayer hall, gatehouse, Hazuri Bagh Baradari, Minar base, a Food Street restaurant with a roof terrace, a bazaar shop and a hotel lobby.
- Nothing floats, nothing cuts through anything else, windows keep real sizes (0.9 to 1.5 m wide).

## 4. Vehicles

Motorcycles are 60 to 75 % of Lahore's traffic, so the mix is led by CD70s and CG125s. Then auto rickshaws, Qingqi motorcycle rickshaws, loader rickshaws, Mehran, Alto, Cultus, Corolla, City, Civic, Bolan, Hilux, a small truck and the Metrobus. The new models are made in Blender as smooth curved bodies from published sizes and reference photos, with separate glass, lamps, mirrors, wheels and seats. Lahore vehicles carry Punjab plates.

Example size, Corolla Altis: 4620 x 1775 x 1475 mm, wheelbase 2700 mm.

## 5. Driving and movement

Flyovers and ramps are solid, smooth surfaces for the player, traffic and wheels, with parapets. Nobody falls through or jumps between levels: a vehicle on the bridge stays on the bridge.

## 6. Limits

The target PC has Intel UHD graphics and 8 GB of memory.

- 1280x720 at 50 fps or better around Azadi Chowk and Food Street.
- At most 450 draw calls and 1.2 million triangles in view.
- At most 25 MB downloaded for Lahore. Instancing, merged blocks, compressed models.

## 7. Order of work

Each step ends with tests, a real-key drive, a frame rate figure and photos, and is committed in small pieces.

1. City choice, Lahore map, flyover driving, start in the park.
2. Minar-e-Pakistan, Badshahi Mosque, Hazuri Bagh, the fort front.
3. Building kit and assembler for the old city and Food Street.
4. Lahore vehicles.
5. Interiors.
6. Light, materials and final balance.

Sources for the figures: OpenStreetMap; Wikipedia articles on Minar-e-Pakistan and Badshahi Mosque; Punjab Auqaf (steps); Toyota Indus (Corolla); JICA and Dunya News traffic counts.
