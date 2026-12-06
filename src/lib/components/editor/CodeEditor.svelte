<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import {
		autocompletion,
		completeAnyWord,
		completeFromList,
		ifNotIn,
		snippetCompletion
	} from '@codemirror/autocomplete';
	import { indentWithTab } from '@codemirror/commands';
	import { cpp } from '@codemirror/lang-cpp';
	import { python } from '@codemirror/lang-python';
	import { StreamLanguage, type StreamParser } from '@codemirror/language';
	import { verilog } from '@codemirror/legacy-modes/mode/verilog';
	import { EditorState } from '@codemirror/state';
	import { EditorView, keymap } from '@codemirror/view';
	import { basicSetup } from 'codemirror';

	const IDF = [
		['gpio_reset_pin', 'gpio.h'],
		['gpio_set_direction', 'gpio.h'],
		['gpio_set_level', 'gpio.h'],
		['gpio_get_level', 'gpio.h'],
		['gpio_config', 'gpio.h'],
		['gpio_config_t', 'gpio.h'],
		['gpio_num_t', 'gpio.h'],
		['gpio_mode_t', 'gpio.h'],
		['GPIO_MODE_OUTPUT', 'gpio.h'],
		['GPIO_MODE_INPUT', 'gpio.h'],
		['GPIO_MODE_INPUT_OUTPUT', 'gpio.h'],
		['GPIO_PULLUP_ONLY', 'gpio.h'],
		['GPIO_PULLDOWN_ONLY', 'gpio.h'],
		['GPIO_NUM_0', 'gpio.h'],
		['GPIO_NUM_1', 'gpio.h'],
		['GPIO_NUM_2', 'gpio.h'],
		['GPIO_NUM_3', 'gpio.h'],
		['GPIO_NUM_4', 'gpio.h'],
		['GPIO_NUM_5', 'gpio.h'],
		['GPIO_NUM_6', 'gpio.h'],
		['GPIO_NUM_7', 'gpio.h'],
		['GPIO_NUM_8', 'gpio.h'],
		['GPIO_NUM_9', 'gpio.h'],
		['GPIO_NUM_10', 'gpio.h'],
		['GPIO_NUM_18', 'gpio.h'],
		['GPIO_NUM_19', 'gpio.h'],
		['GPIO_NUM_20', 'gpio.h'],
		['GPIO_NUM_21', 'gpio.h'],
		['vTaskDelay', 'FreeRTOS'],
		['pdMS_TO_TICKS', 'FreeRTOS'],
		['xTaskCreate', 'FreeRTOS'],
		['vTaskDelete', 'FreeRTOS'],
		['TaskHandle_t', 'FreeRTOS'],
		['portTICK_PERIOD_MS', 'FreeRTOS'],
		['printf', 'stdio.h'],
		['snprintf', 'stdio.h'],
		['sprintf', 'stdio.h'],
		['uint8_t', 'stdint.h'],
		['uint16_t', 'stdint.h'],
		['uint32_t', 'stdint.h'],
		['int32_t', 'stdint.h'],
		['bool', 'stdbool.h'],
		['true', 'stdbool.h'],
		['false', 'stdbool.h'],
		['NULL', 'stddef.h'],
		['app_main', 'ESP-IDF entry']
	] as const;

	const chipSources = completeFromList([
		...IDF.map(([label, detail]) => ({ label, detail, type: 'constant' })),
		snippetCompletion('gpio_set_direction(${pin}, GPIO_MODE_OUTPUT);', {
			label: 'gpio_set_direction()',
			detail: 'gpio.h',
			type: 'function'
		}),
		snippetCompletion('gpio_set_level(${pin}, ${1});', {
			label: 'gpio_set_level()',
			detail: 'gpio.h',
			type: 'function'
		}),
		snippetCompletion('vTaskDelay(pdMS_TO_TICKS(${ms}));', {
			label: 'vTaskDelay()',
			detail: 'FreeRTOS',
			type: 'function'
		}),
		snippetCompletion('while (1) {\n\t${}\n}', {
			label: 'while (1)',
			detail: 'main loop',
			type: 'keyword'
		}),
		snippetCompletion('void app_main(void) {\n\t${}\n}', {
			label: 'app_main',
			detail: 'entry point',
			type: 'function'
		})
	]);

	const PYTHON = [
		['print', 'built-in'],
		['time.sleep', 'time'],
		['machine.Pin', 'machine'],
		['machine.reset', 'machine'],
		['microcontroller.reset', 'microcontroller'],
		['board.GPIO', 'board']
	] as const;

	const pythonSources = completeFromList([
		...PYTHON.map(([label, detail]) => ({ label, detail, type: 'function' })),
		snippetCompletion('import time\n\nwhile True:\n    ${}\n    time.sleep(1)', {
			label: 'while True',
			detail: 'main loop',
			type: 'keyword'
		})
	]);

	/** The MCS-51 instructions `litz-asm` encodes, in lower case. */
	const MNEMONICS = new Set(
		`acall add addc ajmp anl cjne clr cpl da dec div djnz inc jb jbc jc jmp jnb jnc jnz jz
		lcall ljmp mov movc movx mul nop orl pop push ret reti rl rlc rr rrc setb sjmp subb
		swap xch xchd xrl`.split(/\s+/)
	);

	/** What the chip defines itself: registers, SFRs, and the bits they expose. */
	const CHIP_NAMES = new Set(
		`a ab b c dptr pc r0 r1 r2 r3 r4 r5 r6 r7 sp dpl dph dpl1 dph1 pcon tcon tmod tl0 tl1
		th0 th1 auxr auxr1 ie scon sbuf ip iph xicon wdt_contr t2con t2mod rcap2l rcap2h tl2
		th2 psw acc it0 ie0 it1 ie1 tr0 tf0 tr1 tf1 ri ti rb8 tb8 ren sm2 sm1 sm0 ex0 et0
		ex1 et1 es ea px0 pt0 px1 pt1 ps cp_rl2 c_t2 tr2 exen2 tclk rclk exf2 tf2 p ov rs0
		rs1 f0 ac cy p0 p1 p2 p3 p4`.split(/\s+/)
	);

	const DIRECTIVES = new Set(['org', 'db', 'dw', 'ds', 'end', 'equ']);

	const asmSources = completeFromList([
		...[...MNEMONICS].map((label) => ({ label: label.toUpperCase(), type: 'keyword' })),
		...[...CHIP_NAMES].map((label) => ({
			label: label.toUpperCase(),
			detail: '8051',
			type: 'constant'
		})),
		...[...DIRECTIVES].map((label) => ({ label: `.${label}`, type: 'keyword' }))
	]);

	/**
	 * 8051 assembly: `;` comments, `#` immediates, labels ending in a colon, and
	 * hex written either `0FFh` or `0x0FF`.
	 */
	const asmParser: StreamParser<null> = {
		token(stream) {
			if (stream.eatSpace()) return null;
			if (stream.match(';')) {
				stream.skipToEnd();
				return 'comment';
			}
			if (stream.match(/^'(?:[^'\\]|\\.)'/)) return 'string';
			if (stream.match(/^[A-Za-z_]\w*(?=\s*:)/)) return 'variableName';
			if (stream.match(/^[0-9][0-9a-fA-F]*[hH](?![\w])/)) return 'number';
			if (stream.match(/^0[xX][0-9a-fA-F]+/)) return 'number';
			if (stream.match(/^[01]+[bB](?![\w])/)) return 'number';
			if (stream.match(/^[0-9]+/)) return 'number';
			if (stream.match(/^\.[A-Za-z]+/)) return 'keyword';
			if (stream.match(/^\$|^[A-Za-z_][\w.]*/)) {
				const word = stream.current().toLowerCase();
				if (MNEMONICS.has(word) || DIRECTIVES.has(word)) return 'keyword';
				if (CHIP_NAMES.has(word.split('.')[0])) return 'atom';
				return 'variableName';
			}
			if (stream.match(/^[,@#+\-*/%&|^~()]/)) return 'operator';
			stream.next();
			return null;
		}
	};

	const VERILOG_NAMES = `module endmodule input output inout wire reg logic signed unsigned
		assign always initial begin end if else case casex casez endcase default for while repeat
		forever function endfunction task endtask localparam parameter integer genvar generate
		endgenerate posedge negedge`.split(/\s+/);

	const verilogSources = completeFromList([
		...VERILOG_NAMES.map((label) => ({ label, type: 'keyword' })),
		{ label: '$display', type: 'function' },
		{ label: '$finish', type: 'function' }
	]);

	let {
		value,
		readonly = false,
		language = 'c',
		onchange
	}: {
		value: string;
		readonly?: boolean;
		language?: 'c' | 'python' | 'asm' | 'verilog';
		onchange?: (text: string) => void;
	} = $props();

	let host: HTMLDivElement;
	let view: EditorView | null = null;

	onMount(() => {
		const syntax =
			language === 'asm'
				? StreamLanguage.define(asmParser)
				: language === 'verilog'
					? StreamLanguage.define(verilog)
					: language === 'python'
						? python()
						: cpp();
		const completion =
			language === 'python'
				? autocompletion({ override: [pythonSources, completeAnyWord] })
				: language === 'asm'
					? autocompletion({ override: [asmSources, completeAnyWord] })
					: language === 'verilog'
						? autocompletion({ override: [verilogSources, completeAnyWord] })
						: autocompletion({
								override: [
									chipSources,
									ifNotIn(
										IDF.map(([label]) => label),
										completeAnyWord
									)
								]
							});
		const extensions = [basicSetup, syntax, completion, EditorView.lineWrapping];
		if (readonly) {
			extensions.push(EditorState.readOnly.of(true));
		} else {
			extensions.push(
				keymap.of([indentWithTab]),
				EditorView.updateListener.of((update) => {
					if (update.docChanged) onchange?.(update.state.doc.toString());
				})
			);
		}
		view = new EditorView({
			parent: host,
			state: EditorState.create({ doc: value, extensions })
		});
	});

	$effect(() => {
		const text = value;
		if (view && view.state.doc.toString() !== text) {
			view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
		}
	});

	onDestroy(() => {
		view?.destroy();
		view = null;
	});
</script>

<div bind:this={host} class="h-full min-h-0 overflow-hidden text-[12px]"></div>

<style>
	:global(.cm-editor) {
		height: 100%;
	}
	:global(.cm-editor.cm-focused) {
		outline: none;
	}
	:global(.cm-scroller) {
		overflow: auto;
	}
</style>
