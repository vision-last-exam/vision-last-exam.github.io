// The same silhouettes identify domains and capabilities throughout VLE.
export const icons = {
  sensing:'M2 12Q12 -3 22 12Q12 27 2 12ZM16 12a4 4 0 1 1-8 0a4 4 0 0 1 8 0M12 11v2',
  tracking:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5M6 14l4-4 3 3 4-4M19 9a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
  decoding:'M12 2 2 7.5 12 13l10-5.5zM2 12l10 5.5L22 12M2 16.5 12 22l10-5.5',
  d01:'M18 6C7-5-5 7 6 18S29 17 18 6ZM6 6c11-11 23 1 12 12S-5 17 6 6Zm7.2 6a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 1 1 2.4 0',
  d02:'M3 9C0 3 7 0 12 6c5-6 12-3 9 3M4 15l8 7 8-7M2 12h6l2-4 3 8 2-4h7',
  d03:'M12 22v-7C12 8 16 4 22 3c0 7-2 11-10 12ZM12 18C5 18 2 14 2 8c7 .5 10 4 10 10Z',
  d04:'M2 21V9l6-4v6l6-4v5h2l1-10h3l2 19zM6 16h1m4 0h1m4 0h1',
  d05:'M1 20 10 5l5 8 3-5 5 12zM6 12l4 2 3-3m2 2 2 3M19 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  d06:'M10 9l1-6q1-3 2 0l1 6 8 5v2l-8-2v5l3 2v1l-5-1-5 1v-1l3-2v-5l-8 2v-2z',
  d07:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM6 4c7 7 7 9 12 16M4 18Q12 9 20 6M13 2q-2 9 9 12M2 11q10 0 9 11',
  d08:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM7 7h.6v.6H7ZM16 7h.6v.6H16ZM7 16h.6v.6H7ZM16 16h.6v.6H16ZM12 12h.3',
  d09:'M9 17V5l12-3v12M9 9l12-3M9 17a3.4 2.7-20 1 1-6.3 2.2A3.4 2.7-20 1 1 9 17ZM21 14a3.4 2.7-20 1 1-6.3 2.2A3.4 2.7-20 1 1 21 14Z',
  d10:'M14 21a10 10 0 1 1 8-10c0 7-10 1-8 6q2 3 0 4ZM7 10a1 1 0 1 1-2 0 1 1 0 1 1 2 0ZM12 6a1 1 0 1 1-2 0 1 1 0 1 1 2 0ZM18 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  d11:'M5 3h14q3 0 3 3v9q0 3-3 3h-8l-6 4v-4q-3 0-3-3V6q0-3 3-3ZM7 10v2m3-5v7m4-8v9m3-6v3',
  d12:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
  video:'M9 6v12l10-6Z',
  images:'M5 3h16v15H5zM2 7v14h15M5 14l5-5 5 5 3-3 3 3M16 7h.1',
  close:'m6 6 12 12M6 18 18 6',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7'
}
export function glyph(key) {
  return '<svg class="glyph" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="'+icons[key]+'"/></svg>'
}

// Public domain results, indexed by model name so chart reordering is safe.
export const domains = [
  {id:'d01', name:'Physical sciences', size:13, passed:{"GPT-6.3 Astra": 2, "GPT-6.1 Sol": 3, "DeepSeek-V4.1-1214": 3, "Gemini-4-Neon": 4, "Kimi-K3.2-Flash": 2, "MiniMax-M4": 1, "Claude Opus 5.6": 4, "Qwen4-Max": 4, "GPT-5.6 Sol": 2, "DeepSeek-V4.1-Flash-1017": 1}},
  {id:'d02', name:'Medicine', size:11, passed:{"GPT-6.3 Astra": 3, "GPT-6.1 Sol": 4, "DeepSeek-V4.1-1214": 4, "Gemini-4-Neon": 1, "Kimi-K3.2-Flash": 2, "MiniMax-M4": 2, "Claude Opus 5.6": 2, "Qwen4-Max": 1, "GPT-5.6 Sol": 2, "DeepSeek-V4.1-Flash-1017": 2}},
  {id:'d03', name:'Biology', size:8, passed:{"GPT-6.3 Astra": 4, "GPT-6.1 Sol": 3, "DeepSeek-V4.1-1214": 2, "Gemini-4-Neon": 1, "Kimi-K3.2-Flash": 2, "MiniMax-M4": 2, "Claude Opus 5.6": 0, "Qwen4-Max": 1, "GPT-5.6 Sol": 1, "DeepSeek-V4.1-Flash-1017": 1}},
  {id:'d04', name:'Industry', size:8, passed:{"GPT-6.3 Astra": 2, "GPT-6.1 Sol": 1, "DeepSeek-V4.1-1214": 3, "Gemini-4-Neon": 1, "Kimi-K3.2-Flash": 1, "MiniMax-M4": 2, "Claude Opus 5.6": 1, "Qwen4-Max": 1, "GPT-5.6 Sol": 2, "DeepSeek-V4.1-Flash-1017": 1}},
  {id:'d05', name:'Earth & architecture', size:10, passed:{"GPT-6.3 Astra": 5, "GPT-6.1 Sol": 3, "DeepSeek-V4.1-1214": 4, "Gemini-4-Neon": 2, "Kimi-K3.2-Flash": 3, "MiniMax-M4": 2, "Claude Opus 5.6": 1, "Qwen4-Max": 2, "GPT-5.6 Sol": 1, "DeepSeek-V4.1-Flash-1017": 2}},
  {id:'d06', name:'Transport & aerospace', size:10, passed:{"GPT-6.3 Astra": 4, "GPT-6.1 Sol": 1, "DeepSeek-V4.1-1214": 1, "Gemini-4-Neon": 2, "Kimi-K3.2-Flash": 0, "MiniMax-M4": 0, "Claude Opus 5.6": 1, "Qwen4-Max": 0, "GPT-5.6 Sol": 0, "DeepSeek-V4.1-Flash-1017": 0}},
  {id:'d07', name:'Sports', size:5, passed:{"GPT-6.3 Astra": 2, "GPT-6.1 Sol": 1, "DeepSeek-V4.1-1214": 1, "Gemini-4-Neon": 1, "Kimi-K3.2-Flash": 1, "MiniMax-M4": 0, "Claude Opus 5.6": 0, "Qwen4-Max": 0, "GPT-5.6 Sol": 0, "DeepSeek-V4.1-Flash-1017": 1}},
  {id:'d08', name:'Games & puzzles', size:14, passed:{"GPT-6.3 Astra": 4, "GPT-6.1 Sol": 1, "DeepSeek-V4.1-1214": 0, "Gemini-4-Neon": 1, "Kimi-K3.2-Flash": 0, "MiniMax-M4": 0, "Claude Opus 5.6": 0, "Qwen4-Max": 0, "GPT-5.6 Sol": 1, "DeepSeek-V4.1-Flash-1017": 0}},
  {id:'d09', name:'Music & acoustics', size:12, passed:{"GPT-6.3 Astra": 4, "GPT-6.1 Sol": 1, "DeepSeek-V4.1-1214": 0, "Gemini-4-Neon": 2, "Kimi-K3.2-Flash": 2, "MiniMax-M4": 2, "Claude Opus 5.6": 2, "Qwen4-Max": 1, "GPT-5.6 Sol": 1, "DeepSeek-V4.1-Flash-1017": 0}},
  {id:'d10', name:'Arts & media', size:7, passed:{"GPT-6.3 Astra": 4, "GPT-6.1 Sol": 3, "DeepSeek-V4.1-1214": 2, "Gemini-4-Neon": 3, "Kimi-K3.2-Flash": 2, "MiniMax-M4": 1, "Claude Opus 5.6": 0, "Qwen4-Max": 1, "GPT-5.6 Sol": 1, "DeepSeek-V4.1-Flash-1017": 1}},
  {id:'d11', name:'Language & HCI', size:18, passed:{"GPT-6.3 Astra": 3, "GPT-6.1 Sol": 0, "DeepSeek-V4.1-1214": 0, "Gemini-4-Neon": 1, "Kimi-K3.2-Flash": 0, "MiniMax-M4": 0, "Claude Opus 5.6": 0, "Qwen4-Max": 0, "GPT-5.6 Sol": 0, "DeepSeek-V4.1-Flash-1017": 0}},
  {id:'d12', name:'Forensics', size:6, passed:{"GPT-6.3 Astra": 5, "GPT-6.1 Sol": 2, "DeepSeek-V4.1-1214": 2, "Gemini-4-Neon": 3, "Kimi-K3.2-Flash": 3, "MiniMax-M4": 2, "Claude Opus 5.6": 1, "Qwen4-Max": 1, "GPT-5.6 Sol": 1, "DeepSeek-V4.1-Flash-1017": 2}},
]
