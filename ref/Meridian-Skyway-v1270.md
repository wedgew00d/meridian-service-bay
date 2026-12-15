# MERIDIAN v1.27.0　暁の回廊　戦闘フィールド目標画

![A区からB区へ向かう巡航時の目標画](Meridian-Skyway-v1270.png)

2026-12-16。内蔵の画像生成機能を使用。作戦03の実演を11.417秒で止めたカット（v1.26.1 の録画フレーム1370）、飛行装備の目標画、整備格納庫の目標画の順で参照した。1枚目の左肩の色とフィンの欠落を修正した2枚目を採用。ゲーム実行時の画面と区別して扱う。

## 画面で見るポイント

- 左の格納庫群と右の青い惑星で、自機が旋回しても方角を判断できる。
- 軌道リングが奥の二本の支柱に降りる。甲板の誘導線は眼前の戦区へ、リングはさらに先の甲板の端へ視線を導く。
- 演出光は機体と進路に集中させる。冷えた鋼板の上を朝日の細長い反射が走る。

## 初回の生成指示

```text
Create ONE breathtaking, landscape 16:9, high-resolution AAA game environment target frame for the original mech action game MERIDIAN, operation SKYWAY, "Corridor at Dawn". Stylized-concept, grounded high-end photoreal real-time PBR art direction with beautiful cinematic atmosphere and precise Japanese hard-surface design. This is the NEW exterior battle arena, a vast orbital flight deck open to space. A full bleed playable third-person vista, HUD OFF.

REFERENCE ROLES — First image is the current game frame: use the low chase camera, general screen placement, scale relationship, rear view, blue boost and open direction of travel as a starting point. Completely re-art the whole environment. Remove ALL interface, distance label, vertical hologram, marker and grid. Second is the player's original equipped AT–12 design reference: show that same machine from BEHIND, lean and athletic in flight, faithful mechanical language and materials. Third is the project's hangar for material, lighting and industrial design DNA only. We have just burst OUT of that hangar and are looking out onto the enormous exterior, never indoors.

Composition and feeling: an exhilarating sense of crossing from a cold, dark foreground into the first sliver of molten sunrise. The environment is the hero. Camera just behind the mech just above shoulder height, wide rectilinear 26mm lens, level horizon, strong vanishing point a bit right of center, plenty of foreground deck rushing by. ONE fully visible white mech in the lower left third, centered at x=28%, feet near y=84%, overall height about 45-52% of the image, head clear of all background tangents. Gliding forward at great speed half a meter above the deck, torso pitched forward, asymmetric spring-loaded legs, one leg tucked, the other trailing, looking away toward the sunlit flight path. Small helmet, ivory chipped armor with tangerine left shoulder, black exposed joints, very narrow waist, long legs, compact light gray forearm equipment, three streamlined swept-back graphite vanes with thin cyan inlays on each side of the back. Two convincing compact ice blue-white thruster cores and a short taper of refractive exhaust spilling over the deck, lit curling wisps at its feet. Sharp machine, no runaway bloom.

Make the location iconic. A sprawling kilometer-long, several-hundred-meter-wide naval service apron without railings in the flight path. On the LEFT, stacks of colossal angular off-white docking blocks, dark graphite hangar mouths lit in warm amber from within, burnt-orange maintenance cranes cantilevered over a sunken side channel, slender catwalks and railings as tiny scale cues. An immense segmented orbital shipbuilding ring sweeps in an elegant single arc high from the upper left, across a portion of the open sky, curving down to a distinct distant split pair of sunlit, sloping white docking pylons like an open gateway marking the next district. The base is WIDE OPEN with long visibility. It is a functional truss megastructure with intervals and deep recesses, never a magical portal. The RIGHT side is much more open: a huge blue Earth-like planet with swirling white clouds cuts diagonally across the upper right and drops below the deck, razor-thin electric blue atmosphere against deep indigo space. A silver orbital transport with two tiny escort specks drifts in profile in the negative sky for scale. Sun peeks around the far pylon, off-center, a restrained star glint, warm edge light catching armor and foreground metal. Blue shadow, pale amber sun, high dynamic range, subtle atmospheric depth, soft cold vapor vent plumes at deck edges catching thin shafts of sunlight.

Keep the broad central 60% of the play space open and low contrast, with room to fight and see distant silhouettes. Strong perspective and designed detail hierarchy. The ground is tactile dark bluish titanium flight deck with large irregular inset runway slabs under a thin sheen of condensation, a few stepped seams, tie-down wells, bands of nonslip texture, bevel glints, recesses, rubbed bare metal at joints, faded ivory paint, and restrained amber inset edge lights. ONE broken golden yellow guidance stripe with inset forward chevrons leads from lower center all the way into the bright gate, warm reflection in the seams. Fragmented, roughness-varied reflections of the morning sky, gliding mech, amber task lights and cyan thrusters. Beautiful areas of calm punctuated by rich credible machinery out at the edges. Delicate directional streaks ONLY at the very near lower edges, clear distant silhouettes. Strong graphic readability at thumbnail size.

No typography, text, logos, numbers, watermark, HUD, borders, panels, map or collage. No generic sci-fi city, no endless greeble carpet, no enclosing tunnel, no star trails, no rain, no combat explosions, no crowds, no extra large robots, no giant handheld object. A single polished, art-directed, expansive and emotionally powerful dawn gameplay frame.
```

## 採用カットの修正指示

最初の出力と飛行装備の目標画を参照。

```text
Precise-object-edit on the FIRST image, an original game environment target frame. The SECOND image is only a design reference for the same mech seen from the front. Reproduce the first 16:9 image at its full native detail and framing with two small corrections to the mech only.

1. In this rear view, the player robot is missing its RIGHT backpack fan. Keep the existing three graphite and cyan fins on the screen LEFT exactly where they are and add a matching fan of THREE long crisp separate dark mechanical vanes with narrow luminous cyan inlaid strips projecting diagonally UP and out toward the RIGHT from its right shoulder blade. They emerge from the mount between the two thrusters and the top of the screen right shoulder, behind the armor, and fan out over the cool negative space of the blue sky on screen right. They are a bit foreshortened in perspective. They must not cover the head or distant gateway. The complete silhouette has 3 clean swept vanes each side, 6 in total, like the other reference.
2. Move the chipped tangerine paint from the screen RIGHT shoulder plate to the top of the screen LEFT shoulder. The screen RIGHT shoulder becomes worn ivory white like the rest of his armor. Preserve all other materials, proportions, hand shapes and the athletic pose gliding away.

LOCK the entire environment, exact cinematic composition, vast sense of space, deck markings and intricate metal details, warm lighting, sunrise in the same position, reflections, planet, sky and spacecraft, hangar cranes, clean twin blue thrusters, depth and color grading of image 1. No other changes. Keep the frame completely clean of text, diagrams, UI or branding.
```
