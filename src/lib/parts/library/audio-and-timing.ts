import * as art from '../art';
import type { PartDef } from '../types';

/**
 * Audio chips (PSG, FM, SID, DACs, amplifiers, speaker, microphone),
 * crystals, oscillators, timers, and op-amps synced with litz-catalog.
 */
export const AUDIO_AND_TIMING_PARTS: PartDef[] = [
	{
		"type": "litz-crystal",
		"name": "Crystal",
		"category": "Passives",
		"keywords": [
			"crystal",
			"xtal",
			"quartz",
			"resonator",
			"clock"
		],
		"width": 48,
		"height": 52,
		"pins": [
			{
				"name": "1",
				"label": "terminal 1",
				"x": -10,
				"y": 28
			},
			{
				"name": "2",
				"label": "terminal 2",
				"x": 10,
				"y": 28
			}
		],
		"attrs": [
			{
				"name": "frequency",
				"type": "string",
				"default": "16m"
			},
			{
				"name": "load_capacitance",
				"type": "string",
				"default": "12p"
			},
			{
				"name": "shunt_capacitance",
				"type": "string",
				"default": "5p"
			},
			{
				"name": "esr",
				"type": "string",
				"default": "50"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-crystal", 2, zoom)
	},
	{
		"type": "litz-oscillator",
		"name": "Oscillator",
		"category": "Passives",
		"keywords": [
			"oscillator",
			"clock",
			"xo",
			"frequency"
		],
		"width": 72,
		"height": 44,
		"pins": [
			{
				"name": "VCC",
				"label": "supply",
				"x": -34,
				"y": -11
			},
			{
				"name": "GND",
				"label": "ground",
				"x": -34,
				"y": 11
			},
			{
				"name": "OUT",
				"label": "clock output",
				"x": 34,
				"y": -11
			},
			{
				"name": "EN",
				"label": "enable",
				"x": 34,
				"y": 11
			}
		],
		"attrs": [
			{
				"name": "frequency",
				"type": "string",
				"default": "16m"
			},
			{
				"name": "duty",
				"type": "string",
				"default": "50"
			},
			{
				"name": "startup",
				"type": "string",
				"default": "1ms"
			},
			{
				"name": "enable",
				"type": "string",
				"default": "high"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-oscillator", 4, zoom)
	},
	{
		"type": "litz-speaker",
		"name": "Speaker",
		"category": "Audio",
		"keywords": [
			"speaker",
			"audio",
			"sound",
			"output"
		],
		"width": 60,
		"height": 70,
		"pins": [
			{
				"name": "1",
				"label": "positive",
				"x": -10,
				"y": 34
			},
			{
				"name": "2",
				"label": "negative",
				"x": 10,
				"y": 34
			}
		],
		"attrs": [
			{
				"name": "power",
				"type": "string",
				"default": "0.5"
			},
			{
				"name": "resistance",
				"type": "string",
				"default": "8"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-speaker", 2, zoom)
	},
	{
		"type": "litz-microphone",
		"name": "Microphone",
		"category": "Audio",
		"keywords": [
			"microphone",
			"mic",
			"audio",
			"input",
			"sound"
		],
		"width": 56,
		"height": 60,
		"pins": [
			{
				"name": "VCC",
				"x": -14.4,
				"y": 30
			},
			{
				"name": "GND",
				"x": 0,
				"y": 30
			},
			{
				"name": "OUT",
				"label": "audio around the bias voltage",
				"x": 14.4,
				"y": 30
			}
		],
		"attrs": [
			{
				"name": "wave",
				"type": "enum",
				"default": "sine",
				"values": [
					"square",
					"sine",
					"triangle",
					"sawtooth"
				]
			},
			{
				"name": "frequency",
				"type": "string",
				"default": "440"
			},
			{
				"name": "amplitude",
				"type": "string",
				"default": "0.1"
			},
			{
				"name": "offset",
				"type": "string",
				"default": "1.65"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-microphone", 3, zoom)
	},
	{
		"type": "litz-audio-potentiometer",
		"name": "Audio potentiometer",
		"category": "Audio",
		"keywords": [
			"potentiometer",
			"audio",
			"volume",
			"log",
			"knob"
		],
		"width": 60,
		"height": 56,
		"pins": [
			{
				"name": "1",
				"x": -20,
				"y": 28
			},
			{
				"name": "2",
				"label": "wiper",
				"x": 0,
				"y": 28
			},
			{
				"name": "3",
				"x": 20,
				"y": 28
			}
		],
		"attrs": [
			{
				"name": "value",
				"type": "string",
				"default": "100"
			},
			{
				"name": "resistance",
				"type": "string",
				"default": "10k"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-audio-potentiometer", 3, zoom)
	},
	{
		"type": "litz-lm1875",
		"name": "LM1875",
		"category": "Audio",
		"keywords": [
			"lm1875",
			"amplifier",
			"audio",
			"opamp"
		],
		"width": 64,
		"height": 62,
		"pins": [
			{
				"name": "IN+",
				"x": -20,
				"y": 28
			},
			{
				"name": "IN-",
				"x": -10,
				"y": 28
			},
			{
				"name": "V-",
				"x": 0,
				"y": 28
			},
			{
				"name": "OUT",
				"x": 10,
				"y": 28
			},
			{
				"name": "V+",
				"x": 20,
				"y": 28
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "string",
				"default": "20"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "25"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-lm1875", 5, zoom)
	},
	{
		"type": "litz-ne555",
		"name": "NE555 Timer",
		"category": "Logic",
		"keywords": [
			"ne555",
			"555",
			"timer",
			"oscillator"
		],
		"width": 116,
		"height": 94,
		"pins": [
			{
				"name": "GND",
				"label": "ground",
				"x": -58,
				"y": -33
			},
			{
				"name": "TRIG",
				"label": "trigger (active below 1/3 VCC)",
				"x": -58,
				"y": -11
			},
			{
				"name": "OUT",
				"label": "timer output",
				"x": -58,
				"y": 11
			},
			{
				"name": "RESET",
				"label": "active-low reset",
				"x": -58,
				"y": 33
			},
			{
				"name": "CTRL",
				"label": "control voltage (2/3 VCC nominal)",
				"x": 58,
				"y": -33
			},
			{
				"name": "THRES",
				"label": "threshold (active above 2/3 VCC)",
				"x": 58,
				"y": -11
			},
			{
				"name": "DISCH",
				"label": "open-collector discharge",
				"x": 58,
				"y": 11
			},
			{
				"name": "VCC",
				"label": "positive supply",
				"x": 58,
				"y": 33
			}
		],
		"attrs": [],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ne555", 8, zoom)
	},
	{
		"type": "litz-mcp6001",
		"name": "MCP6001",
		"category": "Passives",
		"keywords": [
			"mcp6001",
			"opamp",
			"amplifier",
			"analog"
		],
		"width": 116,
		"height": 72,
		"pins": [
			{
				"name": "VOUT",
				"label": "amplifier output",
				"x": -58,
				"y": -22
			},
			{
				"name": "VSS",
				"label": "negative supply, usually ground",
				"x": -58,
				"y": 0
			},
			{
				"name": "VIN+",
				"label": "non-inverting input",
				"x": -58,
				"y": 22
			},
			{
				"name": "VIN-",
				"label": "inverting input",
				"x": 58,
				"y": -22
			},
			{
				"name": "VDD",
				"label": "positive supply, 1.8 V through 6.0 V",
				"x": 58,
				"y": 0
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "number",
				"default": 316000
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-mcp6001", 5, zoom)
	},
	{
		"type": "litz-mcp6002",
		"name": "MCP6002",
		"category": "Passives",
		"keywords": [
			"mcp6002",
			"opamp",
			"amplifier",
			"analog"
		],
		"width": 116,
		"height": 94,
		"pins": [
			{
				"name": "VOUTA",
				"label": "amplifier A output",
				"x": -58,
				"y": -33
			},
			{
				"name": "VINA-",
				"label": "amplifier A inverting input",
				"x": -58,
				"y": -11
			},
			{
				"name": "VINA+",
				"label": "amplifier A non-inverting input",
				"x": -58,
				"y": 11
			},
			{
				"name": "VSS",
				"label": "negative supply, usually ground",
				"x": -58,
				"y": 33
			},
			{
				"name": "VINB+",
				"label": "amplifier B non-inverting input",
				"x": 58,
				"y": -33
			},
			{
				"name": "VINB-",
				"label": "amplifier B inverting input",
				"x": 58,
				"y": -11
			},
			{
				"name": "VOUTB",
				"label": "amplifier B output",
				"x": 58,
				"y": 11
			},
			{
				"name": "VDD",
				"label": "positive supply, 1.8 V through 6.0 V",
				"x": 58,
				"y": 33
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "number",
				"default": 316000
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-mcp6002", 8, zoom)
	},
	{
		"type": "litz-mcp6004",
		"name": "MCP6004",
		"category": "Passives",
		"keywords": [
			"mcp6004",
			"opamp",
			"amplifier",
			"analog"
		],
		"width": 128,
		"height": 160,
		"pins": [
			{
				"name": "VOUTA",
				"label": "amplifier A output",
				"x": -64,
				"y": -66
			},
			{
				"name": "VINA-",
				"label": "amplifier A inverting input",
				"x": -64,
				"y": -44
			},
			{
				"name": "VINA+",
				"label": "amplifier A non-inverting input",
				"x": -64,
				"y": -22
			},
			{
				"name": "VDD",
				"label": "positive supply, 1.8 V through 6.0 V",
				"x": -64,
				"y": 0
			},
			{
				"name": "VINB+",
				"label": "amplifier B non-inverting input",
				"x": -64,
				"y": 22
			},
			{
				"name": "VINB-",
				"label": "amplifier B inverting input",
				"x": -64,
				"y": 44
			},
			{
				"name": "VOUTB",
				"label": "amplifier B output",
				"x": -64,
				"y": 66
			},
			{
				"name": "VOUTC",
				"label": "amplifier C output",
				"x": 64,
				"y": -66
			},
			{
				"name": "VINC-",
				"label": "amplifier C inverting input",
				"x": 64,
				"y": -44
			},
			{
				"name": "VINC+",
				"label": "amplifier C non-inverting input",
				"x": 64,
				"y": -22
			},
			{
				"name": "VSS",
				"label": "negative supply, usually ground",
				"x": 64,
				"y": 0
			},
			{
				"name": "VIND+",
				"label": "amplifier D non-inverting input",
				"x": 64,
				"y": 22
			},
			{
				"name": "VIND-",
				"label": "amplifier D inverting input",
				"x": 64,
				"y": 44
			},
			{
				"name": "VOUTD",
				"label": "amplifier D output",
				"x": 64,
				"y": 66
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "number",
				"default": 316000
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-mcp6004", 14, zoom)
	},
	{
		"type": "litz-lm386",
		"name": "LM386",
		"category": "Audio",
		"keywords": [
			"lm386",
			"amplifier",
			"audio"
		],
		"width": 116,
		"height": 94,
		"pins": [
			{
				"name": "GAIN1",
				"label": "gain setting, with GAIN8",
				"x": -58,
				"y": -33
			},
			{
				"name": "IN-",
				"label": "inverting input",
				"x": -58,
				"y": -11
			},
			{
				"name": "IN+",
				"label": "non-inverting input",
				"x": -58,
				"y": 11
			},
			{
				"name": "GND",
				"x": -58,
				"y": 33
			},
			{
				"name": "OUT",
				"label": "speaker output, AC-coupled",
				"x": 58,
				"y": -33
			},
			{
				"name": "VS",
				"label": "supply",
				"x": 58,
				"y": -11
			},
			{
				"name": "BYPASS",
				"label": "bias bypass",
				"x": 58,
				"y": 11
			},
			{
				"name": "GAIN8",
				"label": "gain setting, with GAIN1",
				"x": 58,
				"y": 33
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "string",
				"default": "20"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-lm386", 8, zoom)
	},
	{
		"type": "litz-lm4871",
		"name": "LM4871",
		"category": "Audio",
		"keywords": [
			"lm4871",
			"amplifier",
			"audio"
		],
		"width": 116,
		"height": 94,
		"pins": [
			{
				"name": "SHUTDOWN",
				"label": "enable, high to run",
				"x": -58,
				"y": -33
			},
			{
				"name": "BYPASS",
				"x": -58,
				"y": -11
			},
			{
				"name": "IN+",
				"x": -58,
				"y": 11
			},
			{
				"name": "IN-",
				"x": -58,
				"y": 33
			},
			{
				"name": "VO1",
				"label": "bridge output, positive",
				"x": 58,
				"y": -33
			},
			{
				"name": "VO2",
				"label": "bridge output, negative",
				"x": 58,
				"y": -11
			},
			{
				"name": "VDD",
				"x": 58,
				"y": 11
			},
			{
				"name": "GND",
				"x": 58,
				"y": 33
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "string",
				"default": "10"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-lm4871", 8, zoom)
	},
	{
		"type": "litz-tda2822m",
		"name": "TDA2822M",
		"category": "Audio",
		"keywords": [
			"tda2822m",
			"amplifier",
			"stereo",
			"audio"
		],
		"width": 124,
		"height": 94,
		"pins": [
			{
				"name": "OUT1",
				"label": "channel 1 output, AC-coupled",
				"x": -62,
				"y": -33
			},
			{
				"name": "VCC",
				"x": -62,
				"y": -11
			},
			{
				"name": "OUT2",
				"label": "channel 2 output, AC-coupled",
				"x": -62,
				"y": 11
			},
			{
				"name": "GND",
				"x": -62,
				"y": 33
			},
			{
				"name": "IN2-",
				"x": 62,
				"y": -33
			},
			{
				"name": "IN2+",
				"x": 62,
				"y": -11
			},
			{
				"name": "IN1+",
				"x": 62,
				"y": 11
			},
			{
				"name": "IN1-",
				"x": 62,
				"y": 33
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "string",
				"default": "90"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "9"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-tda2822m", 8, zoom)
	},
	{
		"type": "litz-i2s-dac",
		"name": "I2S DAC",
		"category": "Audio",
		"keywords": [
			"i2s",
			"dac",
			"audio"
		],
		"width": 146,
		"height": 68,
		"pins": [
			{
				"name": "VCC",
				"x": -54,
				"y": 34
			},
			{
				"name": "GND",
				"x": -36,
				"y": 34
			},
			{
				"name": "BCLK",
				"label": "bit clock",
				"x": -18,
				"y": 34
			},
			{
				"name": "LRC",
				"label": "left/right clock (word select)",
				"x": 0,
				"y": 34
			},
			{
				"name": "DIN",
				"label": "serial data, MSB first",
				"x": 18,
				"y": 34
			},
			{
				"name": "LOUT",
				"label": "left line output around 1.65 V",
				"x": 36,
				"y": 34
			},
			{
				"name": "ROUT",
				"label": "right line output around 1.65 V",
				"x": 54,
				"y": 34
			}
		],
		"attrs": [],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-i2s-dac", 7, zoom)
	},
	{
		"type": "litz-max98357a",
		"name": "MAX98357A",
		"category": "Audio",
		"keywords": [
			"max98357a",
			"i2s",
			"amp",
			"audio"
		],
		"width": 164,
		"height": 68,
		"pins": [
			{
				"name": "BCLK",
				"label": "bit clock",
				"x": -63,
				"y": 34
			},
			{
				"name": "LRC",
				"label": "left/right clock (word select)",
				"x": -45,
				"y": 34
			},
			{
				"name": "DIN",
				"label": "serial data, MSB first",
				"x": -27,
				"y": 34
			},
			{
				"name": "VIN",
				"x": -9,
				"y": 34
			},
			{
				"name": "GND",
				"x": 9,
				"y": 34
			},
			{
				"name": "OUT+",
				"label": "bridge output, positive",
				"x": 27,
				"y": 34
			},
			{
				"name": "OUT-",
				"label": "bridge output, negative",
				"x": 45,
				"y": 34
			},
			{
				"name": "SD_MODE",
				"label": "shutdown and gain select, high to run",
				"x": 63,
				"y": 34
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "string",
				"default": "3"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-max98357a", 8, zoom)
	},
	{
		"type": "litz-pam8302",
		"name": "PAM8302",
		"category": "Audio",
		"keywords": [
			"pam8302",
			"amp",
			"mono",
			"audio"
		],
		"width": 146,
		"height": 68,
		"pins": [
			{
				"name": "VIN",
				"x": -54,
				"y": 34
			},
			{
				"name": "GND",
				"x": -36,
				"y": 34
			},
			{
				"name": "SD",
				"label": "enable, high to run",
				"x": -18,
				"y": 34
			},
			{
				"name": "IN+",
				"x": 0,
				"y": 34
			},
			{
				"name": "IN-",
				"x": 18,
				"y": 34
			},
			{
				"name": "OUT+",
				"label": "bridge output, positive",
				"x": 36,
				"y": 34
			},
			{
				"name": "OUT-",
				"label": "bridge output, negative",
				"x": 54,
				"y": 34
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "string",
				"default": "16"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-pam8302", 7, zoom)
	},
	{
		"type": "litz-pam8403",
		"name": "PAM8403",
		"category": "Audio",
		"keywords": [
			"pam8403",
			"amp",
			"stereo",
			"audio"
		],
		"width": 182,
		"height": 68,
		"pins": [
			{
				"name": "OUTL+",
				"label": "left bridge output, positive",
				"x": -72,
				"y": 34
			},
			{
				"name": "OUTL-",
				"label": "left bridge output, negative",
				"x": -54,
				"y": 34
			},
			{
				"name": "OUTR+",
				"label": "right bridge output, positive",
				"x": -36,
				"y": 34
			},
			{
				"name": "OUTR-",
				"label": "right bridge output, negative",
				"x": -18,
				"y": 34
			},
			{
				"name": "VDD",
				"x": 0,
				"y": 34
			},
			{
				"name": "GND",
				"x": 18,
				"y": 34
			},
			{
				"name": "INL",
				"x": 36,
				"y": 34
			},
			{
				"name": "INR",
				"x": 54,
				"y": 34
			},
			{
				"name": "SHDN",
				"label": "enable, high to run",
				"x": 72,
				"y": 34
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "string",
				"default": "16"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-pam8403", 9, zoom)
	},
	{
		"type": "litz-tpa2016",
		"name": "TPA2016",
		"category": "Audio",
		"keywords": [
			"tpa2016",
			"i2c",
			"amp",
			"audio"
		],
		"width": 182,
		"height": 68,
		"pins": [
			{
				"name": "VIN",
				"x": -72,
				"y": 34
			},
			{
				"name": "GND",
				"x": -54,
				"y": 34
			},
			{
				"name": "SDA",
				"label": "I2C data, address 0x58",
				"x": -36,
				"y": 34
			},
			{
				"name": "SCL",
				"label": "I2C clock",
				"x": -18,
				"y": 34
			},
			{
				"name": "SHDN",
				"label": "enable, high to run",
				"x": 0,
				"y": 34
			},
			{
				"name": "IN+",
				"x": 18,
				"y": 34
			},
			{
				"name": "IN-",
				"x": 36,
				"y": 34
			},
			{
				"name": "OUT+",
				"label": "bridge output, positive",
				"x": 54,
				"y": 34
			},
			{
				"name": "OUT-",
				"label": "bridge output, negative",
				"x": 72,
				"y": 34
			}
		],
		"attrs": [
			{
				"name": "gain",
				"type": "string",
				"default": "2"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-tpa2016", 9, zoom)
	},
	{
		"type": "litz-sn76489",
		"name": "SN76489 PSG",
		"category": "Audio",
		"keywords": [
			"sn76489",
			"psg",
			"sound",
			"sega",
			"audio"
		],
		"width": 132,
		"height": 160,
		"pins": [
			{
				"name": "AUDIO",
				"label": "mixed audio",
				"x": -66,
				"y": -66
			},
			{
				"name": "CE",
				"label": "chip enable, active low",
				"x": -66,
				"y": -44
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": -66,
				"y": -22
			},
			{
				"name": "D1",
				"x": -66,
				"y": 0
			},
			{
				"name": "D2",
				"x": -66,
				"y": 22
			},
			{
				"name": "D3",
				"x": -66,
				"y": 44
			},
			{
				"name": "D4",
				"x": -66,
				"y": 66
			},
			{
				"name": "D5",
				"x": 66,
				"y": -66
			},
			{
				"name": "D6",
				"x": 66,
				"y": -44
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": 66,
				"y": -22
			},
			{
				"name": "GND",
				"x": 66,
				"y": 0
			},
			{
				"name": "VCC",
				"x": 66,
				"y": 22
			},
			{
				"name": "WE",
				"label": "write enable, rising edge",
				"x": 66,
				"y": 44
			}
		],
		"attrs": [],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-sn76489", 13, zoom)
	},
	{
		"type": "litz-ay-3-8910",
		"name": "AY-3-8910 PSG",
		"category": "Audio",
		"keywords": [
			"ay-3-8910",
			"psg",
			"sound",
			"audio"
		],
		"width": 144,
		"height": 252,
		"pins": [
			{
				"name": "BDIR",
				"label": "bus direction and strobe",
				"x": -72,
				"y": -112
			},
			{
				"name": "BC1",
				"label": "bus control 1",
				"x": -72,
				"y": -98
			},
			{
				"name": "BC2",
				"label": "bus control 2, normally tied high",
				"x": -72,
				"y": -84
			},
			{
				"name": "D0",
				"label": "data/address, least significant bit",
				"x": -72,
				"y": -70
			},
			{
				"name": "D1",
				"x": -72,
				"y": -56
			},
			{
				"name": "D2",
				"x": -72,
				"y": -42
			},
			{
				"name": "D3",
				"x": -72,
				"y": -28
			},
			{
				"name": "D4",
				"x": -72,
				"y": -14
			},
			{
				"name": "D5",
				"x": -72,
				"y": 0
			},
			{
				"name": "D6",
				"x": -72,
				"y": 14
			},
			{
				"name": "D7",
				"label": "data/address, most significant bit",
				"x": -72,
				"y": 28
			},
			{
				"name": "GND",
				"x": -72,
				"y": 42
			},
			{
				"name": "VCC",
				"x": -72,
				"y": 56
			},
			{
				"name": "OUTA",
				"label": "channel A analog output, around VCC/2",
				"x": -72,
				"y": 70
			},
			{
				"name": "OUTB",
				"label": "channel B analog output, around VCC/2",
				"x": -72,
				"y": 84
			},
			{
				"name": "OUTC",
				"label": "channel C analog output, around VCC/2",
				"x": -72,
				"y": 98
			},
			{
				"name": "/RESET",
				"label": "clears every register when low",
				"x": -72,
				"y": 112
			},
			{
				"name": "IOA0",
				"x": 72,
				"y": -112
			},
			{
				"name": "IOA1",
				"x": 72,
				"y": -98
			},
			{
				"name": "IOA2",
				"x": 72,
				"y": -84
			},
			{
				"name": "IOA3",
				"x": 72,
				"y": -70
			},
			{
				"name": "IOA4",
				"x": 72,
				"y": -56
			},
			{
				"name": "IOA5",
				"x": 72,
				"y": -42
			},
			{
				"name": "IOA6",
				"x": 72,
				"y": -28
			},
			{
				"name": "IOA7",
				"x": 72,
				"y": -14
			},
			{
				"name": "IOB0",
				"x": 72,
				"y": 0
			},
			{
				"name": "IOB1",
				"x": 72,
				"y": 14
			},
			{
				"name": "IOB2",
				"x": 72,
				"y": 28
			},
			{
				"name": "IOB3",
				"x": 72,
				"y": 42
			},
			{
				"name": "IOB4",
				"x": 72,
				"y": 56
			},
			{
				"name": "IOB5",
				"x": 72,
				"y": 70
			},
			{
				"name": "IOB6",
				"x": 72,
				"y": 84
			},
			{
				"name": "IOB7",
				"x": 72,
				"y": 98
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "1789772"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			},
			{
				"name": "variant",
				"type": "string",
				"default": "ay"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ay-3-8910", 33, zoom)
	},
	{
		"type": "litz-ay-3-8912",
		"name": "AY-3-8912 PSG",
		"category": "Audio",
		"keywords": [
			"ay-3-8912",
			"psg",
			"sound",
			"audio"
		],
		"width": 140,
		"height": 244,
		"pins": [
			{
				"name": "BDIR",
				"x": -70,
				"y": -108
			},
			{
				"name": "BC1",
				"x": -70,
				"y": -90
			},
			{
				"name": "BC2",
				"x": -70,
				"y": -72
			},
			{
				"name": "D0",
				"x": -70,
				"y": -54
			},
			{
				"name": "D1",
				"x": -70,
				"y": -36
			},
			{
				"name": "D2",
				"x": -70,
				"y": -18
			},
			{
				"name": "D3",
				"x": -70,
				"y": 0
			},
			{
				"name": "D4",
				"x": -70,
				"y": 18
			},
			{
				"name": "D5",
				"x": -70,
				"y": 36
			},
			{
				"name": "D6",
				"x": -70,
				"y": 54
			},
			{
				"name": "D7",
				"x": -70,
				"y": 72
			},
			{
				"name": "GND",
				"x": -70,
				"y": 90
			},
			{
				"name": "VCC",
				"x": -70,
				"y": 108
			},
			{
				"name": "OUTA",
				"x": 70,
				"y": -108
			},
			{
				"name": "OUTB",
				"x": 70,
				"y": -90
			},
			{
				"name": "OUTC",
				"x": 70,
				"y": -72
			},
			{
				"name": "/RESET",
				"x": 70,
				"y": -54
			},
			{
				"name": "IOA0",
				"x": 70,
				"y": -36
			},
			{
				"name": "IOA1",
				"x": 70,
				"y": -18
			},
			{
				"name": "IOA2",
				"x": 70,
				"y": 0
			},
			{
				"name": "IOA3",
				"x": 70,
				"y": 18
			},
			{
				"name": "IOA4",
				"x": 70,
				"y": 36
			},
			{
				"name": "IOA5",
				"x": 70,
				"y": 54
			},
			{
				"name": "IOA6",
				"x": 70,
				"y": 72
			},
			{
				"name": "IOA7",
				"x": 70,
				"y": 90
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "1789772"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			},
			{
				"name": "variant",
				"type": "string",
				"default": "ay"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ay-3-8912", 25, zoom)
	},
	{
		"type": "litz-ym2149",
		"name": "YM2149 SSG",
		"category": "Audio",
		"keywords": [
			"ym2149",
			"ssg",
			"psg",
			"yamaha",
			"audio"
		],
		"width": 144,
		"height": 252,
		"pins": [
			{
				"name": "BDIR",
				"x": -72,
				"y": -112
			},
			{
				"name": "BC1",
				"x": -72,
				"y": -98
			},
			{
				"name": "BC2",
				"x": -72,
				"y": -84
			},
			{
				"name": "D0",
				"x": -72,
				"y": -70
			},
			{
				"name": "D1",
				"x": -72,
				"y": -56
			},
			{
				"name": "D2",
				"x": -72,
				"y": -42
			},
			{
				"name": "D3",
				"x": -72,
				"y": -28
			},
			{
				"name": "D4",
				"x": -72,
				"y": -14
			},
			{
				"name": "D5",
				"x": -72,
				"y": 0
			},
			{
				"name": "D6",
				"x": -72,
				"y": 14
			},
			{
				"name": "D7",
				"x": -72,
				"y": 28
			},
			{
				"name": "GND",
				"x": -72,
				"y": 42
			},
			{
				"name": "VCC",
				"x": -72,
				"y": 56
			},
			{
				"name": "OUTA",
				"x": -72,
				"y": 70
			},
			{
				"name": "OUTB",
				"x": -72,
				"y": 84
			},
			{
				"name": "OUTC",
				"x": -72,
				"y": 98
			},
			{
				"name": "/RESET",
				"x": -72,
				"y": 112
			},
			{
				"name": "SEL",
				"label": "low halves the clock",
				"x": 72,
				"y": -112
			},
			{
				"name": "IOA0",
				"x": 72,
				"y": -98
			},
			{
				"name": "IOA1",
				"x": 72,
				"y": -84
			},
			{
				"name": "IOA2",
				"x": 72,
				"y": -70
			},
			{
				"name": "IOA3",
				"x": 72,
				"y": -56
			},
			{
				"name": "IOA4",
				"x": 72,
				"y": -42
			},
			{
				"name": "IOA5",
				"x": 72,
				"y": -28
			},
			{
				"name": "IOA6",
				"x": 72,
				"y": -14
			},
			{
				"name": "IOA7",
				"x": 72,
				"y": 0
			},
			{
				"name": "IOB0",
				"x": 72,
				"y": 14
			},
			{
				"name": "IOB1",
				"x": 72,
				"y": 28
			},
			{
				"name": "IOB2",
				"x": 72,
				"y": 42
			},
			{
				"name": "IOB3",
				"x": 72,
				"y": 56
			},
			{
				"name": "IOB4",
				"x": 72,
				"y": 70
			},
			{
				"name": "IOB5",
				"x": 72,
				"y": 84
			},
			{
				"name": "IOB6",
				"x": 72,
				"y": 98
			},
			{
				"name": "IOB7",
				"x": 72,
				"y": 112
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "2000000"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			},
			{
				"name": "variant",
				"type": "string",
				"default": "ym"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ym2149", 34, zoom)
	},
	{
		"type": "litz-ym2151",
		"name": "YM2151 OPM",
		"category": "Audio",
		"keywords": [
			"ym2151",
			"opm",
			"fm",
			"yamaha",
			"audio"
		],
		"width": 140,
		"height": 226,
		"pins": [
			{
				"name": "A0",
				"label": "address when low, data when high",
				"x": -70,
				"y": -99
			},
			{
				"name": "CLK",
				"label": "master clock, nominally 3.58 MHz",
				"x": -70,
				"y": -81
			},
			{
				"name": "CS",
				"label": "chip select, active low",
				"x": -70,
				"y": -63
			},
			{
				"name": "CT1",
				"label": "general-purpose control output, register 0x1b bit 6",
				"x": -70,
				"y": -45
			},
			{
				"name": "CT2",
				"label": "general-purpose control output, register 0x1b bit 7",
				"x": -70,
				"y": -27
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": -70,
				"y": -9
			},
			{
				"name": "D1",
				"x": -70,
				"y": 9
			},
			{
				"name": "D2",
				"x": -70,
				"y": 27
			},
			{
				"name": "D3",
				"x": -70,
				"y": 45
			},
			{
				"name": "D4",
				"x": -70,
				"y": 63
			},
			{
				"name": "D5",
				"x": -70,
				"y": 81
			},
			{
				"name": "D6",
				"x": -70,
				"y": 99
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": 70,
				"y": -99
			},
			{
				"name": "GND",
				"label": "two ground pins",
				"x": 70,
				"y": -81
			},
			{
				"name": "IC",
				"label": "initial clear, active low",
				"x": 70,
				"y": -63
			},
			{
				"name": "IRQ",
				"label": "timer interrupt, open drain and active low",
				"x": 70,
				"y": -45
			},
			{
				"name": "PHI1",
				"label": "DAC bit clock, half the master clock",
				"x": 70,
				"y": -27
			},
			{
				"name": "RD",
				"label": "status read, active low",
				"x": 70,
				"y": -9
			},
			{
				"name": "SH1",
				"label": "sample and hold for the right word, falls at the word boundary",
				"x": 70,
				"y": 9
			},
			{
				"name": "SH2",
				"label": "sample and hold for the left word, falls at the end of the frame",
				"x": 70,
				"y": 27
			},
			{
				"name": "SO",
				"label": "serial DAC data, least significant bit first",
				"x": 70,
				"y": 45
			},
			{
				"name": "VDD",
				"x": 70,
				"y": 63
			},
			{
				"name": "WR",
				"label": "write strobe, active low",
				"x": 70,
				"y": 81
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "3579545"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ym2151", 23, zoom)
	},
	{
		"type": "litz-ym2413",
		"name": "YM2413 OPLL",
		"category": "Audio",
		"keywords": [
			"ym2413",
			"opll",
			"fm",
			"yamaha",
			"audio"
		],
		"width": 136,
		"height": 204,
		"pins": [
			{
				"name": "GND",
				"x": -68,
				"y": -88
			},
			{
				"name": "D2",
				"x": -68,
				"y": -66
			},
			{
				"name": "D3",
				"x": -68,
				"y": -44
			},
			{
				"name": "D4",
				"x": -68,
				"y": -22
			},
			{
				"name": "D5",
				"x": -68,
				"y": 0
			},
			{
				"name": "D6",
				"x": -68,
				"y": 22
			},
			{
				"name": "D7",
				"x": -68,
				"y": 44
			},
			{
				"name": "XIN",
				"label": "master clock, usually 3.579545 MHz; the model paces itself",
				"x": -68,
				"y": 66
			},
			{
				"name": "XOUT",
				"x": -68,
				"y": 88
			},
			{
				"name": "A0",
				"label": "low selects the register address, high the data",
				"x": 68,
				"y": -88
			},
			{
				"name": "/WE",
				"label": "write enable, latches on the falling edge",
				"x": 68,
				"y": -66
			},
			{
				"name": "/CS",
				"x": 68,
				"y": -44
			},
			{
				"name": "/IC",
				"label": "resets every register when low",
				"x": 68,
				"y": -22
			},
			{
				"name": "MO",
				"label": "melody output, around VCC/2",
				"x": 68,
				"y": 0
			},
			{
				"name": "RO",
				"label": "rhythm output, around VCC/2",
				"x": 68,
				"y": 22
			},
			{
				"name": "VCC",
				"x": 68,
				"y": 44
			},
			{
				"name": "D0",
				"x": 68,
				"y": 66
			},
			{
				"name": "D1",
				"x": 68,
				"y": 88
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "3579545"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ym2413", 18, zoom)
	},
	{
		"type": "litz-ym2612",
		"name": "YM2612 OPN2",
		"category": "Audio",
		"keywords": [
			"ym2612",
			"opn2",
			"fm",
			"genesis",
			"audio"
		],
		"width": 140,
		"height": 208,
		"pins": [
			{
				"name": "A0",
				"label": "address when low, data when high",
				"x": -70,
				"y": -90
			},
			{
				"name": "A1",
				"label": "register bank: low for channels 1 to 3, high for channels 4 to 6",
				"x": -70,
				"y": -72
			},
			{
				"name": "CLK",
				"label": "master clock, nominally 7.67 MHz",
				"x": -70,
				"y": -54
			},
			{
				"name": "CS",
				"label": "chip select, active low",
				"x": -70,
				"y": -36
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": -70,
				"y": -18
			},
			{
				"name": "D1",
				"x": -70,
				"y": 0
			},
			{
				"name": "D2",
				"x": -70,
				"y": 18
			},
			{
				"name": "D3",
				"x": -70,
				"y": 36
			},
			{
				"name": "D4",
				"x": -70,
				"y": 54
			},
			{
				"name": "D5",
				"x": -70,
				"y": 72
			},
			{
				"name": "D6",
				"x": -70,
				"y": 90
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": 70,
				"y": -90
			},
			{
				"name": "GND",
				"label": "digital and analog ground pins",
				"x": 70,
				"y": -72
			},
			{
				"name": "IC",
				"label": "initial clear, active low",
				"x": 70,
				"y": -54
			},
			{
				"name": "IRQ",
				"label": "timer interrupt, open drain and active low",
				"x": 70,
				"y": -36
			},
			{
				"name": "MOL",
				"label": "left channel analog output",
				"x": 70,
				"y": -18
			},
			{
				"name": "MOR",
				"label": "right channel analog output",
				"x": 70,
				"y": 0
			},
			{
				"name": "RD",
				"label": "status read, active low",
				"x": 70,
				"y": 18
			},
			{
				"name": "VCC",
				"label": "digital supply",
				"x": 70,
				"y": 36
			},
			{
				"name": "AVCC",
				"label": "analog supply for the output stage",
				"x": 70,
				"y": 54
			},
			{
				"name": "WR",
				"label": "write strobe, active low",
				"x": 70,
				"y": 72
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "7670445"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ym2612", 21, zoom)
	},
	{
		"type": "litz-ym3012",
		"name": "YM3012 DAC-MS",
		"category": "Audio",
		"keywords": [
			"ym3012",
			"dac",
			"yamaha",
			"audio"
		],
		"width": 132,
		"height": 160,
		"pins": [
			{
				"name": "BC",
				"label": "bias compensation, usually a capacitor to ground",
				"x": -66,
				"y": -66
			},
			{
				"name": "BUFF",
				"label": "DAC current output, normally the input of a buffer amplifier",
				"x": -66,
				"y": -44
			},
			{
				"name": "CH1",
				"label": "channel 1 sample-and-hold output",
				"x": -66,
				"y": -22
			},
			{
				"name": "CH2",
				"label": "channel 2 sample-and-hold output",
				"x": -66,
				"y": 0
			},
			{
				"name": "CLOCK",
				"label": "serial clock, one bit shifted on each rising edge",
				"x": -66,
				"y": 22
			},
			{
				"name": "COM",
				"label": "common input of both sample-and-hold switches",
				"x": -66,
				"y": 44
			},
			{
				"name": "GND",
				"label": "digital and analog ground pins",
				"x": -66,
				"y": 66
			},
			{
				"name": "ICL",
				"label": "initial clear, active low",
				"x": 66,
				"y": -66
			},
			{
				"name": "MP",
				"label": "DAC centre voltage, normally RB through a buffer",
				"x": 66,
				"y": -44
			},
			{
				"name": "RB",
				"label": "internal half-supply reference",
				"x": 66,
				"y": -22
			},
			{
				"name": "SAM1",
				"label": "falling edge latches channel 1",
				"x": 66,
				"y": 0
			},
			{
				"name": "SAM2",
				"label": "falling edge latches channel 2",
				"x": 66,
				"y": 22
			},
			{
				"name": "SD",
				"label": "serial data, least significant bit first",
				"x": 66,
				"y": 44
			},
			{
				"name": "VDD",
				"x": 66,
				"y": 66
			}
		],
		"attrs": [
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ym3012", 14, zoom)
	},
	{
		"type": "litz-ym3014b",
		"name": "YM3014B DAC",
		"category": "Audio",
		"keywords": [
			"ym3014b",
			"dac",
			"yamaha",
			"audio"
		],
		"width": 124,
		"height": 94,
		"pins": [
			{
				"name": "CLOCK",
				"label": "serial clock, one bit shifted on each rising edge",
				"x": -62,
				"y": -33
			},
			{
				"name": "GND",
				"x": -62,
				"y": -11
			},
			{
				"name": "LOAD",
				"label": "latches the word on its trailing edge",
				"x": -62,
				"y": 11
			},
			{
				"name": "MP",
				"label": "output reference, normally half the supply through a buffer",
				"x": -62,
				"y": 33
			},
			{
				"name": "OUT",
				"label": "analog output around MP",
				"x": 62,
				"y": -33
			},
			{
				"name": "RB",
				"label": "internal half-supply reference, needs an external buffer",
				"x": 62,
				"y": -11
			},
			{
				"name": "SD",
				"label": "serial data",
				"x": 62,
				"y": 11
			},
			{
				"name": "VDD",
				"x": 62,
				"y": 33
			}
		],
		"attrs": [
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ym3014b", 8, zoom)
	},
	{
		"type": "litz-ym3438",
		"name": "YM3438 OPN2C",
		"category": "Audio",
		"keywords": [
			"ym3438",
			"opn2c",
			"fm",
			"yamaha",
			"audio"
		],
		"width": 140,
		"height": 208,
		"pins": [
			{
				"name": "A0",
				"label": "address when low, data when high",
				"x": -70,
				"y": -90
			},
			{
				"name": "A1",
				"label": "register bank: low for channels 1 to 3, high for channels 4 to 6",
				"x": -70,
				"y": -72
			},
			{
				"name": "CLK",
				"label": "master clock, nominally 7.67 MHz",
				"x": -70,
				"y": -54
			},
			{
				"name": "CS",
				"label": "chip select, active low",
				"x": -70,
				"y": -36
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": -70,
				"y": -18
			},
			{
				"name": "D1",
				"x": -70,
				"y": 0
			},
			{
				"name": "D2",
				"x": -70,
				"y": 18
			},
			{
				"name": "D3",
				"x": -70,
				"y": 36
			},
			{
				"name": "D4",
				"x": -70,
				"y": 54
			},
			{
				"name": "D5",
				"x": -70,
				"y": 72
			},
			{
				"name": "D6",
				"x": -70,
				"y": 90
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": 70,
				"y": -90
			},
			{
				"name": "GND",
				"label": "digital and analog ground pins",
				"x": 70,
				"y": -72
			},
			{
				"name": "IC",
				"label": "initial clear, active low",
				"x": 70,
				"y": -54
			},
			{
				"name": "IRQ",
				"label": "timer interrupt, open drain and active low",
				"x": 70,
				"y": -36
			},
			{
				"name": "MOL",
				"label": "left channel analog output",
				"x": 70,
				"y": -18
			},
			{
				"name": "MOR",
				"label": "right channel analog output",
				"x": 70,
				"y": 0
			},
			{
				"name": "RD",
				"label": "status read, active low",
				"x": 70,
				"y": 18
			},
			{
				"name": "VCC",
				"label": "digital supply",
				"x": 70,
				"y": 36
			},
			{
				"name": "AVCC",
				"label": "analog supply for the output stage",
				"x": 70,
				"y": 54
			},
			{
				"name": "WR",
				"label": "write strobe, active low",
				"x": 70,
				"y": 72
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "7670445"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ym3438", 21, zoom)
	},
	{
		"type": "litz-ym3812",
		"name": "YM3812 OPL2",
		"category": "Audio",
		"keywords": [
			"ym3812",
			"opl2",
			"fm",
			"adlib",
			"audio"
		],
		"width": 136,
		"height": 204,
		"pins": [
			{
				"name": "A0",
				"label": "address latch when low, data register when high",
				"x": -68,
				"y": -88
			},
			{
				"name": "CS",
				"label": "chip select, active low",
				"x": -68,
				"y": -66
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": -68,
				"y": -44
			},
			{
				"name": "D1",
				"x": -68,
				"y": -22
			},
			{
				"name": "D2",
				"x": -68,
				"y": 0
			},
			{
				"name": "D3",
				"x": -68,
				"y": 22
			},
			{
				"name": "D4",
				"x": -68,
				"y": 44
			},
			{
				"name": "D5",
				"x": -68,
				"y": 66
			},
			{
				"name": "D6",
				"x": -68,
				"y": 88
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": 68,
				"y": -88
			},
			{
				"name": "GND",
				"x": 68,
				"y": -66
			},
			{
				"name": "MO",
				"label": "16-bit serial sample frame: pad bits, mantissa, exponent",
				"x": 68,
				"y": -44
			},
			{
				"name": "RD",
				"label": "status read, active low",
				"x": 68,
				"y": -22
			},
			{
				"name": "SH",
				"label": "frame latch, falls after the sixteenth bit",
				"x": 68,
				"y": 0
			},
			{
				"name": "SY",
				"label": "serial bit clock, master clock / 4",
				"x": 68,
				"y": 22
			},
			{
				"name": "VCC",
				"x": 68,
				"y": 44
			},
			{
				"name": "WR",
				"label": "write strobe, active low",
				"x": 68,
				"y": 66
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "3579545"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ym3812", 17, zoom)
	},
	{
		"type": "litz-ymf262",
		"name": "YMF262 OPL3",
		"category": "Audio",
		"keywords": [
			"ymf262",
			"opl3",
			"fm",
			"soundblaster",
			"audio"
		],
		"width": 140,
		"height": 226,
		"pins": [
			{
				"name": "A0",
				"label": "address or data select, low half of the register address",
				"x": -70,
				"y": -99
			},
			{
				"name": "A1",
				"label": "register array select: low for the OPL2-compatible bank",
				"x": -70,
				"y": -81
			},
			{
				"name": "CLK",
				"label": "master clock, nominally 14.31818 MHz",
				"x": -70,
				"y": -63
			},
			{
				"name": "CS",
				"label": "chip select, active low",
				"x": -70,
				"y": -45
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": -70,
				"y": -27
			},
			{
				"name": "D1",
				"x": -70,
				"y": -9
			},
			{
				"name": "D2",
				"x": -70,
				"y": 9
			},
			{
				"name": "D3",
				"x": -70,
				"y": 27
			},
			{
				"name": "D4",
				"x": -70,
				"y": 45
			},
			{
				"name": "D5",
				"x": -70,
				"y": 63
			},
			{
				"name": "D6",
				"x": -70,
				"y": 81
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": -70,
				"y": 99
			},
			{
				"name": "DOAB",
				"label": "serial data for output channels A and B, LSB first",
				"x": 70,
				"y": -99
			},
			{
				"name": "DOCD",
				"label": "serial data for output channels C and D, LSB first",
				"x": 70,
				"y": -81
			},
			{
				"name": "GND",
				"x": 70,
				"y": -63
			},
			{
				"name": "IC",
				"label": "initial clear, active low",
				"x": 70,
				"y": -45
			},
			{
				"name": "IRQ",
				"label": "timer interrupt, open drain and active low",
				"x": 70,
				"y": -27
			},
			{
				"name": "RD",
				"label": "status read, active low",
				"x": 70,
				"y": -9
			},
			{
				"name": "SMPAC",
				"label": "channel A and C sample latch, falls after the first word",
				"x": 70,
				"y": 9
			},
			{
				"name": "SMPBD",
				"label": "channel B and D sample latch, falls after the second word",
				"x": 70,
				"y": 27
			},
			{
				"name": "SY",
				"label": "serial bit clock, master clock / 8",
				"x": 70,
				"y": 45
			},
			{
				"name": "TEST",
				"label": "LSI test pin, leave unconnected",
				"x": 70,
				"y": 63
			},
			{
				"name": "VDD",
				"x": 70,
				"y": 81
			},
			{
				"name": "WR",
				"label": "write strobe, active low",
				"x": 70,
				"y": 99
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "14318180"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-ymf262", 24, zoom)
	},
	{
		"type": "litz-yac512",
		"name": "YAC512 DAC",
		"category": "Audio",
		"keywords": [
			"yac512",
			"dac",
			"opl3",
			"yamaha",
			"audio"
		],
		"width": 132,
		"height": 182,
		"pins": [
			{
				"name": "AOUT",
				"label": "converted output, feed back to SWIN through a buffer",
				"x": -66,
				"y": -77
			},
			{
				"name": "CH1",
				"label": "channel 1 sample-and-hold output",
				"x": -66,
				"y": -55
			},
			{
				"name": "CH2",
				"label": "channel 2 sample-and-hold output",
				"x": -66,
				"y": -33
			},
			{
				"name": "CLK",
				"label": "serial clock, one bit shifted on each rising edge",
				"x": -66,
				"y": -11
			},
			{
				"name": "CV",
				"label": "internal half-supply reference, needs an external capacitor",
				"x": -66,
				"y": 11
			},
			{
				"name": "DIN",
				"label": "serial data, least significant bit first",
				"x": -66,
				"y": 33
			},
			{
				"name": "FSEL",
				"label": "high for offset binary, low for two's complement",
				"x": -66,
				"y": 55
			},
			{
				"name": "GND",
				"x": -66,
				"y": 77
			},
			{
				"name": "MP",
				"label": "DAC centre voltage, normally CV through a buffer",
				"x": 66,
				"y": -77
			},
			{
				"name": "SMP1",
				"label": "falling edge latches the shift register into channel 2",
				"x": 66,
				"y": -55
			},
			{
				"name": "SMP2",
				"label": "falling edge latches the shift register into channel 1",
				"x": 66,
				"y": -33
			},
			{
				"name": "SWIN",
				"label": "sample-and-hold analog input, driven by the buffered AOUT",
				"x": 66,
				"y": -11
			},
			{
				"name": "TST1",
				"label": "LSI test pin, connect to VDD",
				"x": 66,
				"y": 11
			},
			{
				"name": "TST2",
				"label": "LSI test pin, leave unconnected",
				"x": 66,
				"y": 33
			},
			{
				"name": "VDD",
				"label": "two supply pins, both at 5 V",
				"x": 66,
				"y": 55
			}
		],
		"attrs": [
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-yac512", 15, zoom)
	},
	{
		"type": "litz-sid-6581",
		"name": "MOS 6581 SID",
		"category": "Audio",
		"keywords": [
			"6581",
			"sid",
			"c64",
			"synth",
			"audio"
		],
		"width": 140,
		"height": 262,
		"pins": [
			{
				"name": "CAP1A",
				"x": -70,
				"y": -117
			},
			{
				"name": "CAP1B",
				"x": -70,
				"y": -99
			},
			{
				"name": "CAP2A",
				"x": -70,
				"y": -81
			},
			{
				"name": "CAP2B",
				"x": -70,
				"y": -63
			},
			{
				"name": "/RESET",
				"label": "clears every register when low for ten clock cycles",
				"x": -70,
				"y": -45
			},
			{
				"name": "PHI2",
				"label": "system clock, data transfers only while high",
				"x": -70,
				"y": -27
			},
			{
				"name": "R/W",
				"x": -70,
				"y": -9
			},
			{
				"name": "/CS",
				"x": -70,
				"y": 9
			},
			{
				"name": "A0",
				"x": -70,
				"y": 27
			},
			{
				"name": "A1",
				"x": -70,
				"y": 45
			},
			{
				"name": "A2",
				"x": -70,
				"y": 63
			},
			{
				"name": "A3",
				"x": -70,
				"y": 81
			},
			{
				"name": "A4",
				"x": -70,
				"y": 99
			},
			{
				"name": "GND",
				"x": -70,
				"y": 117
			},
			{
				"name": "D0",
				"x": 70,
				"y": -117
			},
			{
				"name": "D1",
				"x": 70,
				"y": -99
			},
			{
				"name": "D2",
				"x": 70,
				"y": -81
			},
			{
				"name": "D3",
				"x": 70,
				"y": -63
			},
			{
				"name": "D4",
				"x": 70,
				"y": -45
			},
			{
				"name": "D5",
				"x": 70,
				"y": -27
			},
			{
				"name": "D6",
				"x": 70,
				"y": -9
			},
			{
				"name": "D7",
				"x": 70,
				"y": 9
			},
			{
				"name": "POTY",
				"x": 70,
				"y": 27
			},
			{
				"name": "POTX",
				"x": 70,
				"y": 45
			},
			{
				"name": "VCC",
				"label": "+5 V logic supply",
				"x": 70,
				"y": 63
			},
			{
				"name": "EXT IN",
				"label": "external audio input, mixed with the voices",
				"x": 70,
				"y": 81
			},
			{
				"name": "AUDIO OUT",
				"label": "about 6 V DC, 3 V peak to peak at full volume",
				"x": 70,
				"y": 99
			},
			{
				"name": "VDD",
				"label": "+12 V analogue supply; 9 V on the 8580",
				"x": 70,
				"y": 117
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "985248"
			},
			{
				"name": "model",
				"type": "string",
				"default": "6581"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-sid-6581", 28, zoom)
	},
	{
		"type": "litz-sid-8580",
		"name": "MOS 8580 SID",
		"category": "Audio",
		"keywords": [
			"8580",
			"sid",
			"c64",
			"synth",
			"audio"
		],
		"width": 140,
		"height": 262,
		"pins": [
			{
				"name": "CAP1A",
				"x": -70,
				"y": -117
			},
			{
				"name": "CAP1B",
				"x": -70,
				"y": -99
			},
			{
				"name": "CAP2A",
				"x": -70,
				"y": -81
			},
			{
				"name": "CAP2B",
				"x": -70,
				"y": -63
			},
			{
				"name": "/RESET",
				"x": -70,
				"y": -45
			},
			{
				"name": "PHI2",
				"x": -70,
				"y": -27
			},
			{
				"name": "R/W",
				"x": -70,
				"y": -9
			},
			{
				"name": "/CS",
				"x": -70,
				"y": 9
			},
			{
				"name": "A0",
				"x": -70,
				"y": 27
			},
			{
				"name": "A1",
				"x": -70,
				"y": 45
			},
			{
				"name": "A2",
				"x": -70,
				"y": 63
			},
			{
				"name": "A3",
				"x": -70,
				"y": 81
			},
			{
				"name": "A4",
				"x": -70,
				"y": 99
			},
			{
				"name": "GND",
				"x": -70,
				"y": 117
			},
			{
				"name": "D0",
				"x": 70,
				"y": -117
			},
			{
				"name": "D1",
				"x": 70,
				"y": -99
			},
			{
				"name": "D2",
				"x": 70,
				"y": -81
			},
			{
				"name": "D3",
				"x": 70,
				"y": -63
			},
			{
				"name": "D4",
				"x": 70,
				"y": -45
			},
			{
				"name": "D5",
				"x": 70,
				"y": -27
			},
			{
				"name": "D6",
				"x": 70,
				"y": -9
			},
			{
				"name": "D7",
				"x": 70,
				"y": 9
			},
			{
				"name": "POTY",
				"x": 70,
				"y": 27
			},
			{
				"name": "POTX",
				"x": 70,
				"y": 45
			},
			{
				"name": "VCC",
				"x": 70,
				"y": 63
			},
			{
				"name": "EXT IN",
				"x": 70,
				"y": 81
			},
			{
				"name": "AUDIO OUT",
				"x": 70,
				"y": 99
			},
			{
				"name": "VDD",
				"label": "+9 V analogue supply",
				"x": 70,
				"y": 117
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "985248"
			},
			{
				"name": "model",
				"type": "string",
				"default": "8580"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-sid-8580", 28, zoom)
	},
	{
		"type": "litz-pokey",
		"name": "Atari POKEY",
		"category": "Audio",
		"keywords": [
			"pokey",
			"atari",
			"sound",
			"audio"
		],
		"width": 148,
		"height": 294,
		"pins": [
			{
				"name": "VSS",
				"x": -74,
				"y": -133
			},
			{
				"name": "D3",
				"x": -74,
				"y": -119
			},
			{
				"name": "D4",
				"x": -74,
				"y": -105
			},
			{
				"name": "D5",
				"x": -74,
				"y": -91
			},
			{
				"name": "D6",
				"x": -74,
				"y": -77
			},
			{
				"name": "D7",
				"x": -74,
				"y": -63
			},
			{
				"name": "PHI2",
				"label": "1.78979 MHz NTSC system clock; the model paces itself",
				"x": -74,
				"y": -49
			},
			{
				"name": "P6",
				"x": -74,
				"y": -35
			},
			{
				"name": "P7",
				"x": -74,
				"y": -21
			},
			{
				"name": "P4",
				"x": -74,
				"y": -7
			},
			{
				"name": "P5",
				"x": -74,
				"y": 7
			},
			{
				"name": "P2",
				"x": -74,
				"y": 21
			},
			{
				"name": "P3",
				"x": -74,
				"y": 35
			},
			{
				"name": "P0",
				"x": -74,
				"y": 49
			},
			{
				"name": "P1",
				"x": -74,
				"y": 63
			},
			{
				"name": "/KR2",
				"x": -74,
				"y": 77
			},
			{
				"name": "VCC",
				"x": -74,
				"y": 91
			},
			{
				"name": "/K5",
				"x": -74,
				"y": 105
			},
			{
				"name": "/K4",
				"x": -74,
				"y": 119
			},
			{
				"name": "/K3",
				"x": -74,
				"y": 133
			},
			{
				"name": "/K2",
				"x": 74,
				"y": -133
			},
			{
				"name": "/K1",
				"x": 74,
				"y": -119
			},
			{
				"name": "/K0",
				"x": 74,
				"y": -105
			},
			{
				"name": "SID",
				"x": 74,
				"y": -91
			},
			{
				"name": "/KR1",
				"x": 74,
				"y": -77
			},
			{
				"name": "BCLK",
				"x": 74,
				"y": -63
			},
			{
				"name": "OCLK",
				"x": 74,
				"y": -49
			},
			{
				"name": "SOD",
				"x": 74,
				"y": -35
			},
			{
				"name": "/IRQ",
				"x": 74,
				"y": -21
			},
			{
				"name": "/CS0",
				"label": "low selects the chip",
				"x": 74,
				"y": -7
			},
			{
				"name": "CS1",
				"label": "high selects the chip; a second POKEY uses it for stereo",
				"x": 74,
				"y": 7
			},
			{
				"name": "R/W",
				"x": 74,
				"y": 21
			},
			{
				"name": "A3",
				"x": 74,
				"y": 35
			},
			{
				"name": "A2",
				"x": 74,
				"y": 49
			},
			{
				"name": "A1",
				"x": 74,
				"y": 63
			},
			{
				"name": "A0",
				"x": 74,
				"y": 77
			},
			{
				"name": "AUD",
				"label": "all four voices mixed",
				"x": 74,
				"y": 91
			},
			{
				"name": "D0",
				"x": 74,
				"y": 105
			},
			{
				"name": "D1",
				"x": 74,
				"y": 119
			},
			{
				"name": "D2",
				"x": 74,
				"y": 133
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "1789790"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-pokey", 40, zoom)
	},
	{
		"type": "litz-saa1099",
		"name": "Philips SAA1099",
		"category": "Audio",
		"keywords": [
			"saa1099",
			"philips",
			"sound",
			"audio"
		],
		"width": 136,
		"height": 204,
		"pins": [
			{
				"name": "/WR",
				"x": -68,
				"y": -88
			},
			{
				"name": "/CS",
				"x": -68,
				"y": -66
			},
			{
				"name": "A0",
				"label": "high selects the register address, low writes its data",
				"x": -68,
				"y": -44
			},
			{
				"name": "OUTR",
				"label": "right current-sink output, needs a load resistor",
				"x": -68,
				"y": -22
			},
			{
				"name": "OUTL",
				"label": "left current-sink output, needs a load resistor",
				"x": -68,
				"y": 0
			},
			{
				"name": "IREF",
				"label": "reference current; the model holds it at half the supply",
				"x": -68,
				"y": 22
			},
			{
				"name": "/DTACK",
				"x": -68,
				"y": 44
			},
			{
				"name": "CLK",
				"label": "master clock, usually 8 MHz; the model paces itself",
				"x": -68,
				"y": 66
			},
			{
				"name": "GND",
				"x": -68,
				"y": 88
			},
			{
				"name": "D0",
				"x": 68,
				"y": -88
			},
			{
				"name": "D1",
				"x": 68,
				"y": -66
			},
			{
				"name": "D2",
				"x": 68,
				"y": -44
			},
			{
				"name": "D3",
				"x": 68,
				"y": -22
			},
			{
				"name": "D4",
				"x": 68,
				"y": 0
			},
			{
				"name": "D5",
				"x": 68,
				"y": 22
			},
			{
				"name": "D6",
				"x": 68,
				"y": 44
			},
			{
				"name": "D7",
				"x": 68,
				"y": 66
			},
			{
				"name": "VDD",
				"x": 68,
				"y": 88
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "8000000"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-saa1099", 18, zoom)
	},
	{
		"type": "litz-scc",
		"name": "K051649 SCC",
		"category": "Audio",
		"keywords": [
			"scc",
			"konami",
			"msx",
			"audio"
		],
		"width": 140,
		"height": 244,
		"pins": [
			{
				"name": "A0",
				"label": "least significant register address bit",
				"x": -70,
				"y": -108
			},
			{
				"name": "A1",
				"x": -70,
				"y": -90
			},
			{
				"name": "A2",
				"x": -70,
				"y": -72
			},
			{
				"name": "A3",
				"x": -70,
				"y": -54
			},
			{
				"name": "A4",
				"x": -70,
				"y": -36
			},
			{
				"name": "A5",
				"x": -70,
				"y": -18
			},
			{
				"name": "A6",
				"x": -70,
				"y": 0
			},
			{
				"name": "A7",
				"label": "most significant register address bit",
				"x": -70,
				"y": 18
			},
			{
				"name": "A8",
				"label": "wave bank select, a model extension; the real A8 is not decoded",
				"x": -70,
				"y": 36
			},
			{
				"name": "AUDIO",
				"label": "summed analog output, the resistor ladder reduced to one pin",
				"x": -70,
				"y": 54
			},
			{
				"name": "CLK",
				"label": "bus clock, nominally 3.58 MHz",
				"x": -70,
				"y": 72
			},
			{
				"name": "CS",
				"label": "chip select, active low",
				"x": -70,
				"y": 90
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": -70,
				"y": 108
			},
			{
				"name": "D1",
				"x": 70,
				"y": -108
			},
			{
				"name": "D2",
				"x": 70,
				"y": -90
			},
			{
				"name": "D3",
				"x": 70,
				"y": -72
			},
			{
				"name": "D4",
				"x": 70,
				"y": -54
			},
			{
				"name": "D5",
				"x": 70,
				"y": -36
			},
			{
				"name": "D6",
				"x": 70,
				"y": -18
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": 70,
				"y": 0
			},
			{
				"name": "GND",
				"x": 70,
				"y": 18
			},
			{
				"name": "RD",
				"label": "read strobe, active low; waveform RAM is readable",
				"x": 70,
				"y": 36
			},
			{
				"name": "RESET",
				"label": "reset, active low",
				"x": 70,
				"y": 54
			},
			{
				"name": "VDD",
				"x": 70,
				"y": 72
			},
			{
				"name": "WR",
				"label": "write strobe, active low",
				"x": 70,
				"y": 90
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "3579545"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-scc", 25, zoom)
	},
	{
		"type": "litz-scc-plus",
		"name": "K052539 SCC+",
		"category": "Audio",
		"keywords": [
			"scc+",
			"konami",
			"msx",
			"audio"
		],
		"width": 140,
		"height": 244,
		"pins": [
			{
				"name": "A0",
				"label": "least significant register address bit",
				"x": -70,
				"y": -108
			},
			{
				"name": "A1",
				"x": -70,
				"y": -90
			},
			{
				"name": "A2",
				"x": -70,
				"y": -72
			},
			{
				"name": "A3",
				"x": -70,
				"y": -54
			},
			{
				"name": "A4",
				"x": -70,
				"y": -36
			},
			{
				"name": "A5",
				"x": -70,
				"y": -18
			},
			{
				"name": "A6",
				"x": -70,
				"y": 0
			},
			{
				"name": "A7",
				"label": "most significant register address bit",
				"x": -70,
				"y": 18
			},
			{
				"name": "A8",
				"label": "high selects the second waveform bank and writes all five channels",
				"x": -70,
				"y": 36
			},
			{
				"name": "AUDIO",
				"label": "summed analog output, the resistor ladder reduced to one pin",
				"x": -70,
				"y": 54
			},
			{
				"name": "CLK",
				"label": "bus clock, nominally 3.58 MHz",
				"x": -70,
				"y": 72
			},
			{
				"name": "CS",
				"label": "chip select, active low",
				"x": -70,
				"y": 90
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": -70,
				"y": 108
			},
			{
				"name": "D1",
				"x": 70,
				"y": -108
			},
			{
				"name": "D2",
				"x": 70,
				"y": -90
			},
			{
				"name": "D3",
				"x": 70,
				"y": -72
			},
			{
				"name": "D4",
				"x": 70,
				"y": -54
			},
			{
				"name": "D5",
				"x": 70,
				"y": -36
			},
			{
				"name": "D6",
				"x": 70,
				"y": -18
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": 70,
				"y": 0
			},
			{
				"name": "GND",
				"x": 70,
				"y": 18
			},
			{
				"name": "RD",
				"label": "read strobe, active low; waveform RAM is readable",
				"x": 70,
				"y": 36
			},
			{
				"name": "RESET",
				"label": "reset, active low",
				"x": 70,
				"y": 54
			},
			{
				"name": "VDD",
				"x": 70,
				"y": 72
			},
			{
				"name": "WR",
				"label": "write strobe, active low",
				"x": 70,
				"y": 90
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "3579545"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-scc-plus", 25, zoom)
	},
	{
		"type": "litz-okim6295",
		"name": "OKI MSM6295",
		"category": "Audio",
		"keywords": [
			"okim6295",
			"adpcm",
			"oki",
			"audio"
		],
		"width": 140,
		"height": 208,
		"pins": [
			{
				"name": "A0",
				"label": "least significant register address bit",
				"x": -70,
				"y": -90
			},
			{
				"name": "A1",
				"x": -70,
				"y": -72
			},
			{
				"name": "A2",
				"x": -70,
				"y": -54
			},
			{
				"name": "A3",
				"label": "most significant register address bit",
				"x": -70,
				"y": -36
			},
			{
				"name": "CLK",
				"label": "master clock, nominally 1 MHz",
				"x": -70,
				"y": -18
			},
			{
				"name": "CS",
				"label": "chip select, active low",
				"x": -70,
				"y": 0
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": -70,
				"y": 18
			},
			{
				"name": "D1",
				"x": -70,
				"y": 36
			},
			{
				"name": "D2",
				"x": -70,
				"y": 54
			},
			{
				"name": "D3",
				"x": -70,
				"y": 72
			},
			{
				"name": "D4",
				"x": -70,
				"y": 90
			},
			{
				"name": "D5",
				"x": 70,
				"y": -90
			},
			{
				"name": "D6",
				"x": 70,
				"y": -72
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": 70,
				"y": -54
			},
			{
				"name": "GND",
				"x": 70,
				"y": -36
			},
			{
				"name": "OUT",
				"label": "analog output",
				"x": 70,
				"y": -18
			},
			{
				"name": "RD",
				"label": "status read, active low",
				"x": 70,
				"y": 0
			},
			{
				"name": "RESET",
				"label": "reset, active low",
				"x": 70,
				"y": 18
			},
			{
				"name": "SS",
				"label": "sample-rate select, high for the /132 divider",
				"x": 70,
				"y": 36
			},
			{
				"name": "VDD",
				"x": 70,
				"y": 54
			},
			{
				"name": "WR",
				"label": "write strobe, active low",
				"x": 70,
				"y": 72
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "1000000"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "5"
			},
			{
				"name": "rom-hex",
				"type": "string",
				"default": ""
			},
			{
				"name": "rom",
				"type": "string",
				"default": ""
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-okim6295", 21, zoom)
	},
	{
		"type": "litz-wonderswan-wsg",
		"name": "WonderSwan WSG",
		"category": "Audio",
		"keywords": [
			"wonderswan",
			"wsg",
			"audio"
		],
		"width": 144,
		"height": 238,
		"pins": [
			{
				"name": "A0",
				"label": "least significant address bit",
				"x": -72,
				"y": -105
			},
			{
				"name": "A1",
				"x": -72,
				"y": -91
			},
			{
				"name": "A2",
				"x": -72,
				"y": -77
			},
			{
				"name": "A3",
				"x": -72,
				"y": -63
			},
			{
				"name": "A4",
				"x": -72,
				"y": -49
			},
			{
				"name": "A5",
				"x": -72,
				"y": -35
			},
			{
				"name": "A6",
				"x": -72,
				"y": -21
			},
			{
				"name": "A7",
				"x": -72,
				"y": -7
			},
			{
				"name": "A8",
				"x": -72,
				"y": 7
			},
			{
				"name": "A9",
				"x": -72,
				"y": 21
			},
			{
				"name": "A10",
				"x": -72,
				"y": 35
			},
			{
				"name": "A11",
				"x": -72,
				"y": 49
			},
			{
				"name": "A12",
				"x": -72,
				"y": 63
			},
			{
				"name": "A13",
				"label": "most significant address bit, 16 KiB of waveform RAM",
				"x": -72,
				"y": 77
			},
			{
				"name": "CLK",
				"label": "master clock, nominally 3.072 MHz",
				"x": -72,
				"y": 91
			},
			{
				"name": "CS",
				"label": "chip select, active low",
				"x": -72,
				"y": 105
			},
			{
				"name": "D0",
				"label": "least significant data bit",
				"x": 72,
				"y": -105
			},
			{
				"name": "D1",
				"x": 72,
				"y": -91
			},
			{
				"name": "D2",
				"x": 72,
				"y": -77
			},
			{
				"name": "D3",
				"x": 72,
				"y": -63
			},
			{
				"name": "D4",
				"x": 72,
				"y": -49
			},
			{
				"name": "D5",
				"x": 72,
				"y": -35
			},
			{
				"name": "D6",
				"x": 72,
				"y": -21
			},
			{
				"name": "D7",
				"label": "most significant data bit",
				"x": 72,
				"y": -7
			},
			{
				"name": "GND",
				"x": 72,
				"y": 7
			},
			{
				"name": "IO",
				"label": "high selects the register window, low the waveform RAM",
				"x": 72,
				"y": 21
			},
			{
				"name": "OUTL",
				"label": "left channel output stage",
				"x": 72,
				"y": 35
			},
			{
				"name": "OUTR",
				"label": "right channel output stage",
				"x": 72,
				"y": 49
			},
			{
				"name": "RESET",
				"label": "reset, active low",
				"x": 72,
				"y": 63
			},
			{
				"name": "VDD",
				"x": 72,
				"y": 77
			},
			{
				"name": "WR",
				"label": "write strobe, active low",
				"x": 72,
				"y": 91
			}
		],
		"attrs": [
			{
				"name": "clock",
				"type": "string",
				"default": "3072000"
			},
			{
				"name": "supply",
				"type": "string",
				"default": "3.3"
			}
		],
		draw: (ctx, _part, zoom) => art.drawGeneric(ctx, "litz-wonderswan-wsg", 31, zoom)
	}
];
