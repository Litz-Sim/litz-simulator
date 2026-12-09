# Litz Breadboard

Litz Breadboard is a browser-based breadboard editor built on the Litz simulation engine. The editing flow follows Wokwi, wires are strictly orthogonal like Fritzing, and the canvas layout takes cues from LCEDA (EasyEDA). You place boards and parts on a virtual breadboard, wire them up, and the editor derives the `diagram.json` that Litz consumes.

Everything runs client-side. Simulation uses [`@litz-sim/litz`](https://www.npmjs.com/package/@litz-sim/litz) 0.16.0 compiled to WebAssembly: pressing Run boots one chip per board on the canvas, all chips share the same circuit, and serial output, LEDs, buttons, and seven-segment displays update live.

## Quick start

You need Node 22 (pinned in `.node-version`) and pnpm 11.

```sh
pnpm install
pnpm dev
```

Open <http://localhost:5173/editor>. The root path redirects there. File → Example projects opens a ready-made circuit.

| Command        | What it does                                                |
| -------------- | ----------------------------------------------------------- |
| `pnpm dev`     | Start the Vite dev server.                                  |
| `pnpm check`   | Run `svelte-check` over the project.                        |
| `pnpm test`    | Run unit and component tests; browser tests use local Edge. |
| `pnpm lint`    | Check formatting with Prettier and lint with ESLint.        |
| `pnpm build`   | Build the static site into `dist/`.                         |
| `pnpm preview` | Serve the production build locally.                         |

## Editor

### Breadboards and parts

The canvas supports full-size (830-hole) and half-size (400-hole) breadboards. Holes, power rails, column numbers, and row letters are drawn to scale.

The part library has about 175 entries: development boards, lights and displays, passives, switches and inputs, sensors, motors and drivers, logic ICs, communication and storage, and power. Part names, pins, and attributes are kept aligned with the Litz catalog.

Supported boards include ESP32-C3/C6, ESP32-P4, ESP32-S31, Arduino Uno/Nano/Pro Mini, Arduino Mega 2560, Arduino Leonardo, the ATtiny85 breakout, the CH32V003 breakout, Raspberry Pi Pico and Pico 2, the ESP32-C3 SuperMini, the Seeed XIAO ESP32C6 and RP2040, and the Litz RV32 reference board.

### Placing and moving

Click a part in the library or drag it onto the canvas. Parts snap to nearby holes, and a part pressed into a breadboard becomes part of that net.

You can marquee-select, Shift-click to add to the selection, and drag a whole selection at once. The usual editing actions are available: undo and redo, copy and paste, duplicate in place, arrow-key nudging, and 90° rotation. Tabs let several circuits live side by side.

### Wiring

The wire tool draws horizontal and vertical segments only. Wires run between part pins and breadboard holes, and leave a pin at right angles before they turn.

A net wears one colour. A wire takes the colour of the net it joins, a new net takes a colour its neighbours on the same parts do not wear, and recolouring one wire recolours its whole net. Hovering a wire lights up its net and fades the rest.

Dragging a wire moves its middle channel, which is stored as the `bend` value in the document. Wires that cross boards connect the boards into one shared net.

### Code panel

The bottom Code tab embeds CodeMirror. The browser on the left lists each development board's storage, the volumes of every microSD card and W25Q flash in the circuit, and each board's flash dump, next to the project's own file. `diagram.json` is read-only and regenerated from the canvas on every change, so you can inspect exactly what the simulator receives.

A board running MicroPython or CircuitPython shows its files as Python, with the entry file marked. Files can be added and deleted; they are stored in the document, not in the browser. Completion covers Python (`time`, `machine`, `board`, `microcontroller`) and identifiers already present in the document. The top edge of the bottom panel can be dragged to resize it.

A board whose chip the editor can assemble also lists `program.asm`, in an assembly mode with completion for the chip's mnemonics and registers. The editor assembles it as you type and shows the byte count, or the first error with its line, under the source.

A storage part's volume is a FAT filesystem the firmware mounts: files added or imported there are formatted onto the card when the session starts, and the files the firmware writes come back into the sidebar when it stops. Text files open in the editor; binary files can be downloaded. The `size` attribute on the part sets the capacity. A board's flash is read the same way after a run: selecting it shows the size and exports the raw image.

### Touch and narrow screens

On a tablet, one finger selects and drags parts. Dragging empty canvas pans, and two fingers pinch to zoom while panning. Hit targets and control sizes are enlarged for touch.

Below the `xl` breakpoint, the parts library and inspector collapse into drawers. On touch screens with limited height, the bottom panel also starts shorter so the canvas stays usable in portrait.

### Language

The interface ships in English and Chinese. Switch in Settings; strings live in `messages/en.json` and `messages/zh.json` and are compiled by Paraglide.

## Saving and exporting

| Output              | Where                                      | Contents                                                                   |
| ------------------- | ------------------------------------------ | -------------------------------------------------------------------------- |
| Workspace           | Automatic, browser `localStorage`          | Every tab with its layout, wires, and view state.                          |
| Project in a folder | File → Projects…                           | The same `.litzproject.json`, kept in the folder a CLI link opened.        |
| Project in a bucket | File → Projects…                           | The same `.litzproject.json`, kept in the user's S3 bucket.                |
| Project file        | File → Export project                      | `.litzproject.json` with every tab, ready to import elsewhere.             |
| Single-tab document | File → Export JSON                         | `.litzboard.json` for the active tab, with layout and wire bends, no view. |
| Litz diagram        | Code tab → `diagram.json`                  | Read-only JSON generated for the simulator.                                |
| Image               | File → Export PNG                          | PNG of the current canvas.                                                 |
| Waveform trace      | Simulation → Export VCD, or Analysis panel | VCD of net transitions during the session.                                 |

The workspace is written to `localStorage` under `litz-board.workspace.v1` after every edit. The status bar shows whether the workspace is saved, has unsaved changes, or failed to save. <kbd>⌘S</kbd> / <kbd>Ctrl+S</kbd> or File → Save project writes immediately.

Browser storage is local to one browser and one origin. It does not sync between devices, and clearing site data removes it. The workspace stays under 5 MB; uploaded firmware lives separately in IndexedDB, keyed by content hash. Export a project file to back up or move a workspace, and keep the original image files to restore their references elsewhere.

### Projects in a folder

With a CLI link attached, File → Projects… saves into the folder that link was opened on: one `Name.litzproject.json` per project under `.litz/projects`, written by the daemon and listed back from disc. Nothing leaves the machine, and the folder can be copied, backed up or committed.

This is the default. Settings → Storage → **Projects are kept in** switches between the link's folder and a bucket; the folder only lists while the link is connected.

### Projects in a bucket

With **Projects are kept in** set to an S3 bucket, File → Projects… stores them there instead. Settings → Storage takes a provider, bucket, prefix, access key, and secret key; **Test** lists the bucket to confirm they work. The keys are stored in this browser's `localStorage` and the page signs each request itself, because there is no server here to hold them.

For Amazon S3 or another S3-compatible server, the provider asks for the endpoint (`https://s3.us-east-1.amazonaws.com`) and region. For **Cloudflare R2** it asks for the account ID alone, builds `https://<account>.r2.cloudflarestorage.com`, and signs with region `auto`. An R2 setup needs three pieces:

1. A bucket. With a command line connected, **Create bucket** in the Storage section makes it and allows this page's origin in one press; it needs the account ID and a Cloudflare API token with R2 write access. The Cloudflare API sends no CORS headers, so this call goes through the link rather than from the page.
2. Keys, from R2 → Manage R2 API Tokens → Create API token with **Object Read & Write** on that bucket. Its Access Key ID and Secret Access Key go into Storage. Without a link, make the bucket in the dashboard.
3. A CORS policy on the bucket. **Set CORS** does it with the same API token; without a link, or for another provider, **Copy CORS** puts the policy on the clipboard with this page's origin filled in, and when the editor also runs on `localhost`, run it from both origins and merge the two lists.

Saving writes `Name.litzproject.json` under the prefix. Once a project is attached, every edit uploads two seconds after it settles, and <kbd>⌘S</kbd> uploads immediately; the status bar shows `S3`, `S3 ↑` while a save is in flight, and `S3 !` with the error when one fails. The dialog lists objects newest first with their size and timestamp, and can open or delete them. Opening replaces the workspace like File → Import project.

The browser talks to the bucket directly, so the bucket needs a CORS rule for the site's origin:

```json
[
	{
		"AllowedOrigins": ["https://your-site.example"],
		"AllowedMethods": ["GET", "PUT", "DELETE"],
		"AllowedHeaders": ["*"],
		"ExposeHeaders": ["ETag"],
		"MaxAgeSeconds": 3000
	}
]
```

`GET` covers both the listing and object downloads. A key limited to this prefix keeps the rest of the bucket out of reach.

File → Import project replaces the entire workspace with the file's tabs. If the file is not a valid Litz project, the status bar reports the error and the current workspace is left untouched. File → Import JSON replaces the active tab's diagram with a `.litzboard.json` document and fits it to the viewport.

## File formats

### Project files

A `.litzproject.json` file is a thin wrapper around tabs. Each tab stores its code and a complete `litz-board` document, including the editor-only `view` field:

```json
{
	"format": "litz-project",
	"version": 1,
	"name": "Blink",
	"active": 0,
	"info": {
		"author": "",
		"description": "",
		"version": "",
		"license": ""
	},
	"tabs": [
		{
			"id": "t1",
			"name": "Blink",
			"sketch": {
				"format": "litz-board",
				"version": 1,
				"grid": 20,
				"boards": [],
				"parts": [],
				"wires": [],
				"view": { "panX": 3, "panY": 4, "zoom": 2 }
			}
		}
	]
}
```

`active` is the index of the open tab. Import restores the tab order, active tab, code, layout, wire bends, and view, so the project opens exactly where it was left. `info` holds the author, description, version, and license entered in File → Project info; the dialog's name field renames the open tab, which is where `name` comes from.

### Board documents

The editor uses its own `litz-board` format because Litz's `diagram.json` has nowhere to store wire shapes, part rotation, or canvas positions:

```json
{
	"format": "litz-board",
	"version": 1,
	"grid": 20,
	"boards": [{ "id": "bb1", "type": "breadboard-full", "x": 0, "y": 0, "rotate": 0 }],
	"parts": [
		{ "id": "p1", "type": "litz-led", "x": 410, "y": 98, "rotate": 0, "attrs": { "color": "red" } }
	],
	"wires": [
		{
			"id": "w1",
			"from": { "kind": "pin", "part": "p1", "pin": "A" },
			"to": { "kind": "hole", "board": "bb1", "col": 18, "row": 7 },
			"color": "#c8352c",
			"bend": [{ "u": 0.5, "v": -26 }],
			"style": "ortho"
		}
	],
	"programs": {
		"p2": {
			"runtime": "micropython",
			"firmware": null,
			"rom": null,
			"boot": null,
			"ptable": null,
			"files": [{ "name": "main.py", "text": "print('hello')\n" }]
		}
	}
}
```

`programs` is keyed by part id and exists only for development boards that have been configured. An uploaded image appears as `{ "name": "custom.bin", "key": "…" }`; the bytes stay in IndexedDB, so importing a project on another browser asks for the file again.

Coordinates are canvas units where 20 units equal 0.1 inch, one breadboard pitch. Wires have only horizontal and vertical runs; `bend[].u` positions the middle channel along the chord, and `v` is retained for older files.

When the editor builds `diagram.json`, `src/lib/sketch/export.ts` flattens the visual document. Holes in the same column, holes on the same power rail, pins pressed into holes, and explicit wires are merged into nets first. Junctions are then emitted as pairwise connections, so a three-way node becomes three `connections` entries. The result is what the simulator receives.

## Simulation

### Running a session

Run starts a WebAssembly session and boots every board on the canvas. Each board runs its own chip, and all boards share the circuit formed by the wires. The Run button lives in the header; the Simulation menu adds pause, continue, stepping, restart, analog solve, speed from 0.25× to 4× or as fast as possible, and VCD export.

### Board programs

Every development board picks its own program in the inspector's Program section. The choice is per board, so one canvas can mix a C firmware and two Python boards.

| Runtime       | Boots from                                          | Built-in images                                                                                         |
| ------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Native        | The image you upload or the packaged blinky fixture | ESP32-C3 `blinky.bin`, ATmega328P `uno-blink.hex`, RP2040 `pico-blink.bin`                              |
| MicroPython   | `main.py` on the board's storage                    | ESP32-C3 `micropython-esp32c3.bin`, ESP32-C6 `micropython-esp32c6.bin`, RP2040 `micropython-rp2040.bin` |
| CircuitPython | `code.py` on the board's storage                    | ESP32-C3 `circuitpython-esp32c3.bin`                                                                    |

The 8051 boards take neither: the editor assembles `program.asm` for them. A new file starts as a loop that toggles P1.0, and Run boots the assembled bytes. A source that does not assemble stops the run and names the line in the Log panel.

The Python images and the Mask ROMs are not stored in git. `pnpm firmware` (also run by `pnpm dev` and `pnpm build`) downloads them from micropython.org, circuitpython.org and Espressif's `esp-rom-elfs` release, checks each SHA-256, and converts the RP2040 UF2 into the flat flash image the runner takes. The ESP32-C6 runs MicroPython only: CircuitPython enables BLE, which this engine models on the C3 alone. The RP2040 runs MicroPython only: CircuitPython's boot2 writes into ROM, which the RP2040 model refuses.

A board with no matching built-in image needs an uploaded one. Uploads accept `.bin`, `.hex`, `.elf`, or `.uf2` and are cached in IndexedDB under a content hash; the document keeps only the file name and hash, so exporting a project does not embed megabytes of firmware. Files larger than the browser's storage quota fall back to the in-memory copy for the current tab. ESP32 boards that run a merged Python image also need a Mask ROM ELF; the packaged images pair one automatically.

The classic ESP32 line runs its own bootloader first. Upload a bootloader and partition table together with the Mask ROM; that combination only applies when the diagram has one board, because the engine carries one bootloader per session.

Program files belong to the board, like files on a real device. Files are written to the simulated storage when the session starts: the editor waits for the interpreter's prompt, writes every file over the raw REPL, then resets the interpreter so its normal boot sequence runs `main.py` or `code.py`. On the RP2040 the entry file is executed from the raw REPL instead, because the engine has no second core for MicroPython's soft reset to synchronize with. Staging output is hidden from the Serial panel, which shows only what the program prints. A board with no entry file reports it instead of running.

The Code panel's board list imports text files from the computer (up to 256 KB, no NUL bytes) and exports each one back out. Imported files are ordinary board files: a program can `import` them like any module.

### Multiple boards

A session can hold any number of boards. Each board has its own UART, GPIO state, display buffer, firmware, and storage, so one board's serial output does not appear on another's console.

Each board boots its own image; a board that has no uploaded or built-in image stops the run with an error rather than borrowing another board's firmware. The display panel draws the first board's framebuffer.

### Building from the command line

The editor cannot compile firmware, and the CLI cannot draw a circuit. `litz connect-editor` joins the two on one machine: it prints one line, `ws://127.0.0.1:4317/ws#CODE`, which pastes into the Simulation menu's **Connect to CLI** dialog as-is. Once attached, **Build** in that dialog runs the project's `litz.build.toml` recipe and streams its output; a `litz build --push` from a terminal does the same build and sends its result without pressing anything.

The image is named by its SHA-256 and fetched over the same loopback port, then booted on the board whose id it carries, or on the selected board. The link is loopback-only and every route checks the pairing code, which travels in the URL fragment and therefore never reaches the daemon. It is a development convenience on the same machine; moving a project between devices is a separate storage question, and this is not one.

The same socket carries the project library: File → Projects… lists, saves, opens and deletes the `.litzproject.json` files in the folder the link was opened on. Names are stems — no path can leave `.litz/projects` — and a save is written beside the file and renamed over it, so an interrupted save leaves the previous version readable.

The socket also carries `http.request`: one HTTP request the page names — method, URL, headers, body — which the link makes from its machine and answers with the status, headers and body it got. It exists for the hosts a browser may not call, the Cloudflare API above being the first. The link keeps a 30-second timeout and a 4 MB answer, and the request runs as the link's user, so give the link only the reach the page should have.

Settings → **Command line** connects and disconnects the link, shows the project, version and folder it serves, and keeps the attach URL across reloads. `--token CODE` fixes the pairing code; without it a link that starts where one ran before keeps the code in `.litz/editor.json`, so a restart does not invalidate a bookmark or the copy this page stored.

A link can also live on a server, so the projects stay reachable while the laptop is off, and this page stays where it is served. `litz connect-editor --host 127.0.0.1 --origin https://this.site` behind a TLS proxy takes `wss://your.server/ws#CODE` in the Connect dialog, and the browser remembers it: reopening the editor reattaches on its own, and a bookmark like `https://this.site/#wss://your.server/ws#CODE` skips the dialog. The page sends the pairing code as the socket protocol rather than a query, so the proxy's logs do not record it. `--static dist` is the self-contained variant, for offline or a LAN.

### Bottom panels

| Panel     | Purpose                                                                                                                                                                                      |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Code      | The generated `diagram.json`, board files, `program.asm`, and flash dumps.                                                                                                                   |
| Serial    | Live terminal for one board at a time, with tabs to switch boards when the session has several. Keys go to the board as typed, and Enter sends LF, CR, or CRLF. The badge shows 115200 baud. |
| Plot      | Plot up to four numeric channels parsed from the selected board's serial output.                                                                                                             |
| Screen    | The circuit's whole-frame panels — OLED, TFT, e-paper, Nokia 5110, MAX7219 — at an integer zoom, with touch input for panels wired to an XPT2046.                                            |
| Analysis  | Chip, clock, flash, heap, stop reason, fault, electrical conflicts, GPIO levels, probes, waveforms, protocol decoders, and VCD export.                                                       |
| Meter     | Voltage or current from every multimeter on the canvas, with the mode switch beside each reading.                                                                                            |
| Debug     | Instruction stepping, registers, disassembly, breakpoints, and memory, for every chip with a debug surface.                                                                                  |
| Manifests | Edit custom TOML part and board descriptions; saved in browser storage and passed to the engine on restart.                                                                                  |
| Log       | Timestamped engine events, including errors.                                                                                                                                                 |

The Serial panel is a terminal emulator, so arrow keys, Tab, Esc, and control keys reach the board instead of staying in the browser. Ctrl+C sends `^C` and Ctrl+D sends `^D`; to copy selected text, use ⌘C on macOS or the browser's context menu elsewhere. On touch screens a key strip adds Esc, Tab, `^C`, `^D`, and the arrow keys.

The Analysis panel reads GPIO levels through hidden probes, so it works for every board. The probe tool (`P`) clips a probe to any part pin, including a development board's header pins and pins on parts away from the board; the label can be dragged and the probe renamed or recoloured in the inspector. Each probe reports frequency, duty cycle, voltage range, and a digital waveform. Decoders draw their frames in lanes under the probes, on the same scrollable time axis. Probes and decoders are reattached automatically after a restart.

A multimeter is a part, not a probe. Place one, wire its red `+` lead and black `-` lead across a point to read volts, or in series with the path to read amps, and pick the mode in the inspector or the Meter panel. The reading comes from the analog solve; changing the mode while running reboots the session, because the mode is the meter's resistance.

### Debugger

The Debug panel works on every board whose core the engine can debug: the RISC-V ESP32 family and CH32V003, and the ARMv6-M RP2040, plus any custom WebAssembly chip that answers the debug calls. Pick a board when the canvas has more than one, then step a single instruction or continue until a breakpoint or step budget is reached. The register file is labelled for the core (`x0`–`x31` on RISC-V, `r0`–`r12`, `sp` and `lr` on the RP2040), with a disassembly listing and hexadecimal memory.

Click any disassembly line to toggle a breakpoint at its address; addresses can also be entered manually. Hitting a breakpoint while running pauses the session automatically. This debugger reads and writes machine state directly inside the browser and does not use the GDB protocol.

### Interactive devices

Canvas devices drive the running session directly. Push buttons can be pressed, switches flipped or tilted, potentiometers dragged, and display panels tapped. A panel shows the engine's own frame; double-clicking one opens the Screen panel at a larger zoom. There a drag becomes the XPT2046's raw coordinates, so a driver that reads the touch controller sees the same codes it would on hardware.

The inspector exposes device-specific controls and live state: distance for an HC-SR04, temperature and humidity for an NTC or DHT22, light level for a photoresistor module, voltage and current limit for a bench supply, shaft position for an encoder, axes for a joystick, and keys for a membrane keypad.

## FPGA Playground

View → FPGA Playground opens `/fpga`, a page that takes Verilog instead of a diagram. The source is synthesized by Yosys compiled to WebAssembly in a worker, and the netlist runs on the same page with LEDs, switches, a clock, a waveform and a port table.

The design needs one top module. An input named `clk` or `clock` becomes the clock, `rst` or `reset` the reset button (the active-low `rst_n` forms idle high), `sw`, `sw0…` or `btn…` the switches, and outputs named `led` or `led0…` light the board. Every other port stays visible in the port table; unnamed inputs read zero, and registers start at zero.

Synthesis stops before technology mapping, so the netlist keeps RTL cells (`$dff`, `$mux`, `$add`, …) and a two-valued interpreter evaluates them: combinational cells settle to a fixed point, flip-flops capture on clock edges, and resets follow the cell parameters. Small memories are mapped onto flops by Yosys; a cell the interpreter does not implement is reported by name rather than skipped.

The first synthesis downloads the Yosys runtime (about 90 MB, 14 MB compressed) and the browser caches it. Later designs in the same tab synthesize in a few hundred milliseconds.

## Keyboard shortcuts

| Key             | Action                                      |
| --------------- | ------------------------------------------- |
| `V` / `W`       | Select tool / wire tool                     |
| `A`             | Open the add-part dialog                    |
| `R`             | Rotate selection 90°                        |
| `Delete`        | Delete selection                            |
| `⌘D` / `Ctrl+D` | Duplicate in place                          |
| `⌘C` / `⌘V`     | Copy / paste                                |
| `⌘Z` / `⇧⌘Z`    | Undo / redo                                 |
| `⌘A` / `Ctrl+A` | Select all                                  |
| `⌘S` / `Ctrl+S` | Save the workspace now                      |
| Arrow keys      | Move 20 units; hold Shift to move 100 units |
| Space + drag    | Pan the canvas                              |
| Mouse wheel     | Zoom around the pointer                     |
| `F`             | Fit the diagram to the viewport             |

## Limitations

- Built-in native firmware exists only for ESP32-C3, ATmega328P, and RP2040. C6/P4/S31 boards, the Mega 2560, the Leonardo, the ATtiny85, the CH32V003 and the Pico 2 (RP2350) need a matching image, and the Litz RV32 board needs a WebAssembly MCU component.
- MicroPython on the RP2040 runs the entry file from the raw REPL rather than through a soft reset, so a program that returns leaves the interpreter in raw mode instead of at the friendly prompt.
- Classic ESP32 and ESP32-S3 are Xtensa. The current WebAssembly build does not include those cores, so the part library omits both boards.
- AVR boards have no debugger: the panel reports that the core cannot be debugged.
- Storage volumes live in the workspace (browser storage), so a multi-megabyte file can exceed the browser quota; the status bar reports a failed save. A board's flash dump is read from the last run and exported, not stored in the project.
- There is no project sharing or account system. File → Projects… writes either to the link's local folder or to an S3 bucket the user owns; it is not a Litz service, and bucket keys stay in the browser that entered them.
- Uploaded firmware is cached per browser. Opening a project on another browser or after clearing site data requires uploading the image again.
- Flash size and MAC address are available from the engine API but are not exposed in the UI.

## Deployment

The site is a static SPA and deploys to Cloudflare Pages without a Workers runtime:

| Setting                | Value                        |
| ---------------------- | ---------------------------- |
| Build command          | `pnpm build`                 |
| Build output directory | `dist`                       |
| Node version           | 22 (`.node-version` pins it) |

`adapter-static` emits `index.html` as the SPA fallback. `static/_redirects` sends unknown paths to the client router, and `static/_headers` caches hashed assets under `_app/immutable/` for a year. Cloudflare Pages serves the WASM binary with `application/wasm`; firmware images in `static/firmware/` are published with the rest of the site.

`src/service-worker/index.ts` keeps the editor usable offline. It precaches the hashed build assets and one shell document; navigations go to the network first and only fall back to the cached shell when that fails. Firmware images are cached the first time they are used and revalidated in the background. The app cache is named after a fingerprint of that build's asset list, and `_headers` marks `service-worker.js` for revalidation, so a new deploy is never answered from the previous deploy's cache.

To upload a build without Git integration:

```sh
pnpm build
npx wrangler pages deploy dist
```

## Project layout

```
src/lib/sketch/              document types, edit operations, geometry, wires, export
src/lib/parts/               part definitions and Canvas drawing
src/lib/canvas/              Canvas 2D engine, viewport, input state
src/lib/components/editor/   menus, toolbar, tabs, parts library, canvas, inspector, bottom panel
src/lib/sim/                 Litz WASM backend, run controller, firmware cache, Python staging
src/lib/storage/             S3 client and the project store over a folder or a bucket
src/service-worker/          offline cache and update behaviour
static/firmware/             built-in native images and Python interpreters
```

The editor draws everything on a single Canvas 2D layer. Parts and wires are rendered directly by `src/lib/canvas/engine.ts`; there are no DOM nodes per component, so zooming and panning are redraws rather than CSS transforms.

Some part artwork is derived from Fritzing breadboard views and keeps Fritzing's CC BY-SA 3.0 license; see `src/lib/parts/art/README.md`.
