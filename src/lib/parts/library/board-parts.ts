import type { PartDef, PinDef } from '../types';
import { drawBoard } from './board-art';

const PIN_SPACING = 20;
const PIN_INSET = 6;
const VERTICAL_PADDING = 34;

interface PinSpec {
	name: string;
	gpio?: number;
}

interface BoardSpec {
	type: string;
	name: string;
	keywords: string[];
	width: number;
	/** How many manifest pins sit on the left header. */
	leftCount: number;
	pins: PinSpec[];
	chip?: string;
}

function pin(name: string, gpio?: number): PinSpec {
	return gpio === undefined ? { name } : { name, gpio };
}

function gpioPin(number: number): PinSpec {
	return pin(`GPIO${number}`, number);
}

function picoPin(number: number): PinSpec {
	return pin(`GP${number}`, number);
}

function board(spec: BoardSpec): PartDef {
	const leftCount = Math.min(spec.leftCount, spec.pins.length);
	const rightCount = spec.pins.length - leftCount;
	const rows = Math.max(leftCount, rightCount, 1);
	const height = rows * PIN_SPACING + VERTICAL_PADDING;
	const top = -((rows - 1) * PIN_SPACING) / 2;
	const inset = spec.width / 2 - PIN_INSET;

	// Pins keep manifest order; each one is placed on the header it belongs to.
	const pins: PinDef[] = spec.pins.map((entry, index) => {
		const isLeft = index < leftCount;
		const row = isLeft ? index : index - leftCount;
		return {
			name: entry.name,
			...(entry.gpio === undefined ? {} : { gpio: entry.gpio }),
			x: isLeft ? -inset : inset,
			y: top + row * PIN_SPACING
		};
	});

	const left = spec.pins.slice(0, leftCount).map((entry) => entry.name);
	const right = spec.pins.slice(leftCount).map((entry) => entry.name);

	return {
		type: spec.type,
		name: spec.name,
		category: 'Boards',
		keywords: spec.keywords,
		width: spec.width,
		height,
		pins,
		attrs: [{ name: 'power', type: 'bool', default: true }],
		...(spec.chip === undefined ? {} : { chip: spec.chip }),
		draw: (ctx, _part, zoom) =>
			drawBoard(ctx, {
				left,
				right,
				label: spec.name,
				zoom,
				width: spec.width,
				height
			})
	};
}

interface PlacedPin extends PinSpec {
	/** Header row, 0 at the top. Duplicate power pads leave gaps. */
	row?: number;
}

interface HeaderSpec {
	type: string;
	name: string;
	keywords: string[];
	chip?: string;
	width: number;
	height: number;
	/** Distance from the centre to each header column, and the top pad's y. */
	x: number;
	top: number;
	left: PlacedPin[];
	right: PlacedPin[];
}

/**
 * A board traced from its dimension drawing: the header pads keep the
 * drawing's measured columns and row offset instead of the centring `board()`
 * applies, so pins land on the pads the art shows.
 */
function detailedBoard(spec: HeaderSpec): PartDef {
	const pins: PinDef[] = [];
	const place = (list: PlacedPin[], x: number): void => {
		list.forEach((entry, index) => {
			pins.push({
				name: entry.name,
				...(entry.gpio === undefined ? {} : { gpio: entry.gpio }),
				x,
				y: spec.top + (entry.row ?? index) * PIN_SPACING
			});
		});
	};
	place(spec.left, -spec.x);
	place(spec.right, spec.x);

	return {
		type: spec.type,
		name: spec.name,
		category: 'Boards',
		keywords: spec.keywords,
		width: spec.width,
		height: spec.height,
		pins,
		attrs: [{ name: 'power', type: 'bool', default: true }],
		...(spec.chip === undefined ? {} : { chip: spec.chip }),
		draw: (ctx, _part, zoom) =>
			drawBoard(ctx, {
				left: spec.left.map((entry) => entry.name),
				right: spec.right.map((entry) => entry.name),
				label: spec.name,
				zoom,
				width: spec.width,
				height: spec.height
			})
	};
}

interface GridPin extends PinSpec {
	x: number;
	y: number;
}

/**
 * A board whose pads follow the drawing's own grid: the P4 breaks its GPIOs out
 * to a 2 x 20 header along the top edge instead of two columns.
 */
function pinnedBoard(spec: {
	type: string;
	name: string;
	keywords: string[];
	chip?: string;
	width: number;
	height: number;
	pins: GridPin[];
}): PartDef {
	const pins: PinDef[] = spec.pins.map(({ name, gpio, x, y }) => ({
		name,
		...(gpio === undefined ? {} : { gpio }),
		x,
		y
	}));
	const names = spec.pins.map((entry) => entry.name);
	const half = Math.ceil(names.length / 2);

	return {
		type: spec.type,
		name: spec.name,
		category: 'Boards',
		keywords: spec.keywords,
		width: spec.width,
		height: spec.height,
		pins,
		attrs: [{ name: 'power', type: 'bool', default: true }],
		...(spec.chip === undefined ? {} : { chip: spec.chip }),
		draw: (ctx, _part, zoom) =>
			drawBoard(ctx, {
				left: names.slice(0, half),
				right: names.slice(half),
				label: spec.name,
				zoom,
				width: spec.width,
				height: spec.height
			})
	};
}

/** A vertical header column, first entry at `top`, 2.54 mm apart. A null
 * leaves that row empty, so the rows around it keep their own position. */
function sidePins(x: number, top: number, entries: (PinSpec | null)[]): GridPin[] {
	return entries.flatMap((entry, index) =>
		entry ? [{ ...entry, x, y: top + index * PIN_SPACING }] : []
	);
}

/** A horizontal header row: the entries placed left to right at the given x. */
function strip(y: number, xs: number[], entries: PinSpec[]): GridPin[] {
	return entries.map((entry, index) => ({ ...entry, x: xs[index], y }));
}

const P4_COLUMN = 20;
const P4_X = (col: number): number => -279.89 + col * P4_COLUMN;
/** Traced from the V1.5.2 drawing: J1's two rows sit 20 units apart. */
const P4_OUTER = -273.19;
const P4_INNER = -253.19;

export const BOARD_PARTS: PartDef[] = [
	detailedBoard({
		type: 'board-esp32-c3-devkitm-1',
		name: 'ESP32-C3 DevKitM',
		keywords: ['esp32', 'c3', 'devkitm', 'board', 'mcu', 'devkit'],
		chip: 'esp32c3',
		width: 200,
		height: 306,
		x: 90,
		top: -137,
		// J1 and J3 from the DevKitM user guide, top pad first.
		left: [
			pin('GND.1'),
			pin('3V3'),
			pin('3V3.2'),
			gpioPin(2),
			gpioPin(3),
			pin('GND.2'),
			pin('RST'),
			pin('GND.3'),
			gpioPin(0),
			gpioPin(1),
			gpioPin(10),
			pin('GND.4'),
			pin('5V'),
			pin('5V.2'),
			pin('GND.5')
		],
		right: [
			pin('GND.6'),
			pin('TX', 21),
			pin('RX', 20),
			pin('GND.7'),
			gpioPin(9),
			gpioPin(8),
			pin('GND.8'),
			gpioPin(7),
			gpioPin(6),
			gpioPin(5),
			gpioPin(4),
			pin('GND.9'),
			gpioPin(18),
			gpioPin(19),
			pin('GND.10')
		]
	}),
	detailedBoard({
		type: 'board-esp32-c6-devkitc-1',
		name: 'ESP32-C6-DevKitC-1',
		keywords: ['esp32', 'c6', 'devkitc', 'board', 'mcu', 'devkit'],
		chip: 'esp32c6',
		width: 200,
		height: 407.9,
		x: 90,
		top: -191.5,
		// J1 and J3 from the DevKitC-1 user guide, top pad first. The last pad
		// on each header is not connected.
		left: [
			pin('3V3'),
			pin('RST'),
			gpioPin(4),
			gpioPin(5),
			gpioPin(6),
			gpioPin(7),
			gpioPin(0),
			gpioPin(1),
			gpioPin(8),
			gpioPin(10),
			gpioPin(11),
			gpioPin(2),
			gpioPin(3),
			pin('5V'),
			pin('GND.1')
		],
		right: [
			pin('GND.2'),
			pin('TX', 16),
			pin('RX', 17),
			gpioPin(15),
			gpioPin(23),
			gpioPin(22),
			gpioPin(21),
			gpioPin(20),
			gpioPin(19),
			gpioPin(18),
			gpioPin(9),
			pin('GND.3'),
			gpioPin(13),
			gpioPin(12),
			pin('GND.4')
		]
	}),
	detailedBoard({
		type: 'board-esp32-c6-devkitm-1',
		name: 'ESP32-C6-DevKitM-1',
		keywords: ['esp32', 'c6', 'devkitm', 'board', 'mcu', 'devkit'],
		chip: 'esp32c6',
		width: 200,
		height: 380,
		x: 90,
		top: -177.6,
		// J1 and J3 from the DevKitM-1 user guide, top pad first.
		left: [
			pin('3V3'),
			pin('RST'),
			gpioPin(2),
			gpioPin(3),
			gpioPin(4),
			gpioPin(5),
			gpioPin(0),
			gpioPin(1),
			gpioPin(8),
			gpioPin(6),
			gpioPin(7),
			gpioPin(14),
			pin('GND.1'),
			pin('5V'),
			pin('GND.2')
		],
		right: [
			pin('GND.3'),
			pin('TX', 16),
			pin('RX', 17),
			gpioPin(23),
			gpioPin(22),
			gpioPin(21),
			gpioPin(20),
			gpioPin(19),
			gpioPin(18),
			gpioPin(15),
			gpioPin(9),
			pin('GND.4'),
			gpioPin(13),
			gpioPin(12),
			pin('GND.5')
		]
	}),
	pinnedBoard({
		type: 'board-esp32-p4-function-ev',
		name: 'ESP32-P4-Function-EV',
		keywords: ['esp32', 'p4', 'board', 'mcu', 'devkit'],
		chip: 'esp32p4',
		width: 693,
		height: 583,
		// J1 from the Function-EV user guide: 2 x 20 along the top edge, even
		// pins in the outer row. Columns 14 and 28 are the two unconnected pads.
		pins: (
			[
				[pin('5V'), pin('3V3')],
				[pin('5V.2'), gpioPin(7)],
				[pin('GND.1'), gpioPin(8)],
				[gpioPin(37), gpioPin(23)],
				[gpioPin(38), pin('GND.2')],
				[gpioPin(22), gpioPin(21)],
				[pin('GND.3'), gpioPin(20)],
				[gpioPin(5), gpioPin(6)],
				[gpioPin(4), pin('3V3.2')],
				[pin('GND.4'), gpioPin(3)],
				[gpioPin(1), gpioPin(2)],
				[gpioPin(36), gpioPin(0)],
				[gpioPin(32), pin('GND.5')],
				[null, null],
				[pin('GND.6'), gpioPin(33)],
				[gpioPin(54), gpioPin(26)],
				[pin('GND.7'), gpioPin(48)],
				[gpioPin(46), gpioPin(53)],
				[gpioPin(27), gpioPin(47)],
				[gpioPin(45), pin('GND.8')]
			] as [PinSpec | null, PinSpec | null][]
		).flatMap(([outer, inner], col) =>
			[
				outer ? { ...outer, x: P4_X(col), y: P4_OUTER } : null,
				inner ? { ...inner, x: P4_X(col), y: P4_INNER } : null
			].filter((entry): entry is GridPin => entry !== null)
		)
	}),
	pinnedBoard({
		type: 'board-esp32-s31-coreboard',
		name: 'ESP32-S31 Function CoreBoard',
		keywords: ['esp32', 's31', 'coreboard', 'board', 'mcu', 'devkit'],
		chip: 'esp32s31',
		width: 512,
		height: 433,
		// J2 from the coreboard user guide: 2 x 19 along the top edge, even pins
		// in the outer row.
		pins: (
			[
				[pin('GND.2'), pin('GND.1')],
				[pin('RX0', 59), pin('TX0', 58)],
				[gpioPin(60), pin('BOOT', 61)],
				[pin('GND.3'), gpioPin(2)],
				[gpioPin(3), gpioPin(0)],
				[gpioPin(1), gpioPin(49)],
				[gpioPin(48), gpioPin(47)],
				[gpioPin(46), gpioPin(45)],
				[gpioPin(44), gpioPin(43)],
				[gpioPin(42), gpioPin(40)],
				[gpioPin(38), gpioPin(39)],
				[gpioPin(36), gpioPin(37)],
				[pin('D0', 20), gpioPin(35)],
				[pin('D2', 22), pin('D1', 21)],
				[pin('CLK', 24), pin('D3', 23)],
				[gpioPin(4), pin('CMD', 25)],
				[pin('GND.5'), pin('GND.4')],
				[pin('3V3.2'), pin('3V3')],
				[pin('GND.7'), pin('GND.6')]
			] as [PinSpec, PinSpec][]
		).flatMap(([outer, inner], col) => [
			{ ...outer, x: -192.6 + col * 20, y: -205.5 },
			{ ...inner, x: -192.6 + col * 20, y: -185.5 }
		])
	}),
	pinnedBoard({
		type: 'board-arduino-uno',
		name: 'Arduino Uno',
		keywords: ['arduino', 'uno', 'board', 'mcu', 'devkit'],
		chip: 'atmega328p',
		width: 538,
		height: 418,
		// Traced from the R3 drawing: one digital header along the bottom edge
		// (D0-D7, a 160 mil gap, then D8-D13 with the I2C pads), and power plus
		// analog along the top edge.
		pins: [
			...strip(
				-189.3,
				[-229.24, -209.24, -189.24, -169.24, -149.24, -129.24],
				[pin('A0', 14), pin('A1', 15), pin('A2', 16), pin('A3', 17), pin('A4', 18), pin('A5', 19)]
			),
			...strip(
				-189.3,
				[-89.55, -69.55, -49.55, -29.55, -9.55, 10.45, 30.15],
				[pin('IOREF'), pin('RESET'), pin('3V3'), pin('5V'), pin('GND.1'), pin('GND.2'), pin('VIN')]
			),
			...strip(
				189.79,
				[-228.94, -208.94, -188.94, -168.94, -149.24, -129.24, -109.24, -89.24],
				[
					pin('D0', 0),
					pin('D1', 1),
					pin('D2', 2),
					pin('D3', 3),
					pin('D4', 4),
					pin('D5', 5),
					pin('D6', 6),
					pin('D7', 7)
				]
			),
			...strip(
				189.79,
				[-57.12, -37.42, -17.42, 2.58, 22.58, 42.27, 62.27, 82.27, 102.27, 122.27],
				[
					pin('D8', 8),
					pin('D9', 9),
					pin('D10', 10),
					pin('D11', 11),
					pin('D12', 12),
					pin('D13', 13),
					pin('GND.3'),
					pin('AREF'),
					pin('SDA'),
					pin('SCL')
				]
			)
		]
	}),
	pinnedBoard({
		type: 'board-arduino-nano',
		name: 'Arduino Nano',
		keywords: ['arduino', 'nano', 'board', 'mcu', 'devkit'],
		chip: 'atmega328p',
		width: 338,
		height: 139,
		// Traced from the drawing: both headers run along the long edges, so the
		// board is landscape here. D13 rides the analog row, as it does on the
		// real board, and the two reset/GND pairs are kept apart by suffix.
		pins: [
			...strip(
				-59.53,
				[
					-141.23, -121.23, -101.23, -81.23, -61.23, -41.23, -21.23, -1.23, 18.77, 38.77, 58.77,
					78.77, 98.77, 118.77, 138.77
				],
				[
					pin('VIN'),
					pin('GND.2'),
					pin('RST.2'),
					pin('5V'),
					pin('A7', 21),
					pin('A6', 20),
					pin('A5', 19),
					pin('A4', 18),
					pin('A3', 17),
					pin('A2', 16),
					pin('A1', 15),
					pin('A0', 14),
					pin('AREF'),
					pin('3V3'),
					pin('D13', 13)
				]
			),
			...strip(
				60.04,
				[
					-141.23, -121.23, -101.23, -81.23, -61.23, -41.23, -21.23, -1.23, 18.77, 38.77, 58.77,
					78.77, 98.77, 118.77, 138.77
				],
				[
					pin('D0', 0),
					pin('D1', 1),
					pin('RST.1'),
					pin('GND.1'),
					pin('D2', 2),
					pin('D3', 3),
					pin('D4', 4),
					pin('D5', 5),
					pin('D6', 6),
					pin('D7', 7),
					pin('D8', 8),
					pin('D9', 9),
					pin('D10', 10),
					pin('D11', 11),
					pin('D12', 12)
				]
			)
		]
	}),
	pinnedBoard({
		type: 'board-arduino-pro-mini',
		name: 'Arduino Pro Mini',
		keywords: ['arduino', 'pro', 'mini', 'board', 'mcu', 'devkit'],
		chip: 'atmega328p',
		width: 140,
		height: 259.8,
		// 33.02 x 17.78 mm; 12 pins per side plus the A4-A7 solder pads inboard
		// of the analog header.
		pins: [
			...sidePins(-60, -110, [
				pin('RAW'),
				pin('GND.1'),
				pin('RST.1'),
				pin('VCC'),
				pin('A3', 17),
				pin('A2', 16),
				pin('A1', 15),
				pin('A0', 14),
				pin('D13', 13),
				pin('D12', 12),
				pin('D11', 11),
				pin('D10', 10)
			]),
			...sidePins(60, -110, [
				pin('D1', 1),
				pin('D0', 0),
				pin('RST.2'),
				pin('GND.2'),
				pin('D2', 2),
				pin('D3', 3),
				pin('D4', 4),
				pin('D5', 5),
				pin('D6', 6),
				pin('D7', 7),
				pin('D8', 8),
				pin('D9', 9)
			]),
			...strip(60, [-30, -10, 10, 30], [pin('A4', 18), pin('A5', 19), pin('A6', 20), pin('A7', 21)])
		]
	}),
	pinnedBoard({
		type: 'board-arduino-mega2560',
		name: 'Arduino Mega 2560',
		keywords: ['arduino', 'mega', '2560', 'board', 'mcu', 'devkit'],
		chip: 'atmega2560',
		width: 800,
		height: 420,
		// Traced from the pinout drawing: D0-D13 across the top with D14-D21
		// inboard of the gap, D22-D53 down the far edge (odd pads on the board
		// edge), A0-A15 and the power pads along the bottom.
		pins: [
			...sidePins(-340, -170, [
				pin('D52', 9),
				pin('D50', 11),
				pin('D48', 81),
				pin('D46', 83),
				pin('D44', 85),
				pin('D42', 87),
				pin('D40', 49),
				pin('D38', 31),
				pin('D36', 17),
				pin('D34', 19),
				pin('D32', 21),
				pin('D30', 23),
				pin('D28', 6),
				pin('D26', 4),
				pin('D24', 2),
				pin('D22', 0)
			]),
			...sidePins(-360, -170, [
				pin('D53', 8),
				pin('D51', 10),
				pin('D49', 80),
				pin('D47', 82),
				pin('D45', 84),
				pin('D43', 86),
				pin('D41', 48),
				pin('D39', 50),
				pin('D37', 16),
				pin('D35', 18),
				pin('D33', 20),
				pin('D31', 22),
				pin('D29', 7),
				pin('D27', 5),
				pin('D25', 3),
				pin('D23', 1)
			]),
			...strip(
				190,
				[-320, -300, -280, -260, -240, -220, -200, -180],
				[
					pin('A15', 79),
					pin('A14', 78),
					pin('A13', 77),
					pin('A12', 76),
					pin('A11', 75),
					pin('A10', 74),
					pin('A9', 73),
					pin('A8', 72)
				]
			),
			...strip(
				190,
				[-140, -120, -100, -80, -60, -40, -20, 0],
				[
					pin('A7', 47),
					pin('A6', 46),
					pin('A5', 45),
					pin('A4', 44),
					pin('A3', 43),
					pin('A2', 42),
					pin('A1', 41),
					pin('A0', 40)
				]
			),
			...strip(
				-190,
				[-280, -260, -240, -220, -200, -180, -160, -140],
				[
					pin('D21', 24),
					pin('D20', 25),
					pin('D19', 26),
					pin('D18', 27),
					pin('D17', 56),
					pin('D16', 57),
					pin('D15', 64),
					pin('D14', 65)
				]
			),
			...strip(
				-190,
				[-100, -80, -60, -40, -20, 0, 20, 40],
				[
					pin('D0', 32),
					pin('D1', 33),
					pin('D2', 36),
					pin('D3', 37),
					pin('D4', 53),
					pin('D5', 35),
					pin('D6', 59),
					pin('D7', 60)
				]
			),
			...strip(
				-190,
				[72, 92, 112, 132, 152, 172, 192],
				[
					pin('D8', 61),
					pin('D9', 62),
					pin('D10', 12),
					pin('D11', 13),
					pin('D12', 14),
					pin('D13', 15),
					pin('GND.3')
				]
			),
			...strip(190, [60, 80, 100], [pin('GND.2'), pin('GND.1'), pin('5V')])
		]
	}),
	pinnedBoard({
		type: 'board-arduino-leonardo',
		name: 'Arduino Leonardo',
		keywords: ['arduino', 'leonardo', 'atmega32u4', 'board', 'mcu', 'devkit'],
		chip: 'atmega32u4',
		width: 540,
		height: 420,
		// The Uno footprint: one digital header, and the analog row with the two
		// grounds and 5V along the bottom.
		pins: [
			...strip(
				-200,
				[-232, -212, -192, -172, -152, -132, -112, -92],
				[
					pin('D0', 18),
					pin('D1', 19),
					pin('D2', 17),
					pin('D3', 16),
					pin('D4', 20),
					pin('D5', 14),
					pin('D6', 23),
					pin('D7', 30)
				]
			),
			...strip(
				180,
				[-232, -212, -192, -172, -152, -132],
				[pin('A5', 32), pin('A4', 33), pin('A3', 36), pin('A2', 37), pin('A1', 38), pin('A0', 39)]
			),
			...strip(
				-200,
				[-60, -40, -20, 0, 20, 40],
				[pin('D8', 4), pin('D9', 5), pin('D10', 6), pin('D11', 7), pin('D12', 22), pin('D13', 15)]
			),
			...strip(180, [-72, -52, -32], [pin('GND.2'), pin('GND.1'), pin('5V')])
		]
	}),
	detailedBoard({
		type: 'board-raspberry-pi-pico',
		name: 'Raspberry Pi Pico',
		keywords: ['raspberry', 'pico', 'rp2040', 'board', 'mcu', 'devkit'],
		chip: 'rp2040',
		width: 165.4,
		height: 401.6,
		x: 70,
		top: -190,
		// 51 x 21 mm, 40 pins on a 2.54 mm pitch; pin 1 is GP0 at the USB end.
		left: [
			picoPin(0),
			picoPin(1),
			pin('GND.1'),
			picoPin(2),
			picoPin(3),
			picoPin(4),
			picoPin(5),
			pin('GND.2'),
			picoPin(6),
			picoPin(7),
			picoPin(8),
			picoPin(9),
			pin('GND.3'),
			picoPin(10),
			picoPin(11),
			picoPin(12),
			picoPin(13),
			pin('GND.4'),
			picoPin(14),
			picoPin(15)
		],
		right: [
			pin('VBUS'),
			pin('VSYS'),
			pin('GND.5'),
			pin('3V3_EN'),
			pin('3V3'),
			pin('ADC_VREF'),
			picoPin(28),
			pin('GND.6'),
			picoPin(27),
			picoPin(26),
			pin('RUN'),
			picoPin(22),
			pin('GND.7'),
			picoPin(21),
			picoPin(20),
			picoPin(19),
			picoPin(18),
			pin('GND.8'),
			picoPin(17),
			picoPin(16)
		]
	}),
	pinnedBoard({
		type: 'board-raspberry-pi-pico-2',
		name: 'Raspberry Pi Pico 2',
		keywords: ['raspberry', 'pico', 'pico 2', 'rp2350', 'board', 'mcu', 'devkit'],
		chip: 'rp2350',
		width: 165.4,
		height: 417.3,
		// Traced from the breadboard drawing: 53 x 21 mm, 20 pads a side on the
		// 2.54 mm pitch, pin 1 is GP0 at the USB end. The catalog leaves 3V3_EN
		// and RUN out of the RP2350 board, so those two pads stay empty.
		pins: [
			...sidePins(-69.77, -182, [
				picoPin(0),
				picoPin(1),
				pin('GND.1'),
				picoPin(2),
				picoPin(3),
				picoPin(4),
				picoPin(5),
				pin('GND.2'),
				picoPin(6),
				picoPin(7),
				picoPin(8),
				picoPin(9),
				pin('GND.3'),
				picoPin(10),
				picoPin(11),
				picoPin(12),
				picoPin(13),
				pin('GND.4'),
				picoPin(14),
				picoPin(15)
			]),
			...sidePins(70.12, -182, [
				pin('VBUS'),
				pin('VSYS'),
				pin('GND.5'),
				null,
				pin('3V3'),
				pin('ADC_VREF'),
				picoPin(28),
				pin('GND.6'),
				picoPin(27),
				picoPin(26),
				null,
				picoPin(22),
				pin('GND.7'),
				picoPin(21),
				picoPin(20),
				picoPin(19),
				picoPin(18),
				pin('GND.8'),
				picoPin(17),
				picoPin(16)
			])
		]
	}),
	detailedBoard({
		type: 'board-esp32-c3-supermini',
		name: 'ESP32-C3 SuperMini',
		keywords: ['esp32', 'esp32-c3', 'supermini', 'board', 'mcu', 'devkit', 'wifi'],
		chip: 'esp32c3',
		width: 141.7,
		height: 177.2,
		x: 60,
		top: -70,
		// 18 x 22.52 mm; eight pins per side, USB-C at the top with the two
		// buttons beside it, the antenna at the bottom.
		left: [
			pin('5V'),
			pin('GND'),
			pin('3V3'),
			pin('GPIO4', 4),
			pin('GPIO3', 3),
			pin('GPIO2', 2),
			pin('GPIO1', 1),
			pin('GPIO0', 0)
		],
		right: [
			pin('GPIO5', 5),
			pin('GPIO6', 6),
			pin('GPIO7', 7),
			pin('GPIO8', 8),
			pin('GPIO9', 9),
			pin('GPIO10', 10),
			pin('GPIO20', 20),
			pin('GPIO21', 21)
		]
	}),
	detailedBoard({
		type: 'board-seeed-xiao-esp32c6',
		name: 'Seeed XIAO ESP32C6',
		keywords: ['esp32', 'esp32-c6', 'seeed', 'xiao', 'board', 'mcu', 'devkit', 'wifi'],
		chip: 'esp32c6',
		width: 140.2,
		height: 165.4,
		x: 60,
		top: -60,
		// 17.8 x 21 mm; D0 to D6 down one edge, 5V and D10 to D7 up the other,
		// USB-C at the far end. The pad numbers behind D0 to D10 differ per chip
		// family, which is the whole reason the board is worth naming.
		left: [
			pin('D0', 0),
			pin('D1', 1),
			pin('D2', 2),
			pin('D3', 21),
			pin('D4', 22),
			pin('D5', 23),
			pin('D6', 16)
		],
		right: [
			pin('5V'),
			pin('GND'),
			pin('3V3'),
			pin('D10', 18),
			pin('D9', 20),
			pin('D8', 19),
			pin('D7', 17)
		]
	}),
	detailedBoard({
		type: 'board-seeed-xiao-rp2040',
		name: 'Seeed XIAO RP2040',
		keywords: ['rp2040', 'raspberry', 'seeed', 'xiao', 'board', 'mcu', 'devkit'],
		chip: 'rp2040',
		width: 140.2,
		height: 165.4,
		x: 60,
		top: -60,
		left: [
			pin('D0', 26),
			pin('D1', 27),
			pin('D2', 28),
			pin('D3', 29),
			pin('D4', 6),
			pin('D5', 7),
			pin('D6', 0)
		],
		right: [
			pin('5V'),
			pin('GND'),
			pin('3V3'),
			pin('D10', 3),
			pin('D9', 4),
			pin('D8', 2),
			pin('D7', 1)
		]
	}),
	detailedBoard({
		type: 'board-attiny85',
		name: 'ATtiny85 breakout',
		keywords: ['attiny', 'attiny85', 'avr', 'board', 'mcu'],
		chip: 'attiny85',
		width: 220,
		height: 190,
		x: 80,
		top: -30,
		// A DIP-8 in a breakout's pads: pin 1 to 4 down the left edge, pin 8 to
		// 5 up the right, so the SOIC-like order reads the way the socket does.
		left: [pin('PB5', 5), pin('PB3', 3), pin('PB4', 4), pin('GND')],
		right: [pin('5V'), pin('PB2', 2), pin('PB1', 1), pin('PB0', 0)]
	}),
	detailedBoard({
		type: 'board-stc89c52',
		name: 'STC89C52RC board',
		keywords: ['stc', 'stc89c52', 'stc89c52rc', '8051', 'mcs-51', 'board', 'mcu', 'dip'],
		chip: 'stc89c52',
		width: 180,
		height: 420,
		x: 80,
		top: -190,
		// A DIP-40 in socket order: pins 1-20 down the left, 21-40 down the
		// right. The catalog declares 35 of them, so the rows it leaves out —
		// reset, the two clock pins, PSEN, ALE and EA — keep their place on the
		// package without becoming pads the circuit can reach.
		left: [
			pin('P1.0', 8),
			pin('P1.1', 9),
			pin('P1.2', 10),
			pin('P1.3', 11),
			pin('P1.4', 12),
			pin('P1.5', 13),
			pin('P1.6', 14),
			pin('P1.7', 15),
			{ name: 'P3.0', gpio: 24, row: 9 },
			{ name: 'P3.1', gpio: 25, row: 10 },
			{ name: 'P3.2', gpio: 26, row: 11 },
			{ name: 'P3.3', gpio: 27, row: 12 },
			{ name: 'P3.4', gpio: 28, row: 13 },
			{ name: 'P3.5', gpio: 29, row: 14 },
			{ name: 'P3.6', gpio: 30, row: 15 },
			{ name: 'P3.7', gpio: 31, row: 16 },
			{ name: 'GND.2', row: 18 },
			{ name: 'GND.1', row: 19 }
		],
		right: [
			pin('P2.0', 16),
			pin('P2.1', 17),
			pin('P2.2', 18),
			pin('P2.3', 19),
			pin('P2.4', 20),
			pin('P2.5', 21),
			pin('P2.6', 22),
			pin('P2.7', 23),
			{ name: 'P0.7', gpio: 7, row: 11 },
			{ name: 'P0.6', gpio: 6, row: 12 },
			{ name: 'P0.5', gpio: 5, row: 13 },
			{ name: 'P0.4', gpio: 4, row: 14 },
			{ name: 'P0.3', gpio: 3, row: 15 },
			{ name: 'P0.2', gpio: 2, row: 16 },
			{ name: 'P0.1', gpio: 1, row: 17 },
			{ name: 'P0.0', gpio: 0, row: 18 },
			{ name: 'VCC', row: 19 }
		]
	}),
	pinnedBoard({
		type: 'board-ch32v003',
		name: 'CH32V003 breakout',
		keywords: ['ch32v003', 'wch', 'riscv', 'board', 'mcu'],
		chip: 'ch32v003',
		width: 220,
		height: 260,
		// A TSSOP-20 broken out: the supply and its grounds at the top edge,
		// port C down one side and port D plus the two port A pins down the
		// other.
		pins: [
			...strip(-100, [-20, 0, 20], [pin('3V3'), pin('GND.1'), pin('GND.2')]),
			...sidePins(-80, -60, [
				pin('PC0', 0),
				pin('PC1', 1),
				pin('PC2', 2),
				pin('PC3', 3),
				pin('PC4', 4),
				pin('PC5', 5),
				pin('PC6', 6),
				pin('PC7', 7),
				pin('PA1', 16)
			]),
			...sidePins(80, -60, [
				pin('PA2', 17),
				pin('PD0', 8),
				pin('PD1', 9),
				pin('PD2', 10),
				pin('PD3', 11),
				pin('PD4', 12),
				pin('PD5', 13),
				pin('PD6', 14),
				pin('PD7', 15)
			])
		]
	}),
	board({
		type: 'board-litz-rv32',
		name: 'Litz RV32 reference',
		keywords: ['litz', 'rv32', 'riscv', 'board', 'mcu', 'reference'],
		width: 170,
		leftCount: 9,
		pins: [
			pin('3V3'),
			pin('GND.1'),
			pin('GND.2'),
			gpioPin(0),
			gpioPin(1),
			gpioPin(2),
			gpioPin(3),
			gpioPin(4),
			gpioPin(5),
			gpioPin(6),
			gpioPin(7),
			gpioPin(8),
			gpioPin(9),
			gpioPin(10),
			gpioPin(20),
			gpioPin(21),
			pin('RX', 20),
			pin('TX', 21)
		]
	})
];
