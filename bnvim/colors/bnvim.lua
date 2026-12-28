-- BNVim, the theme on Lacra's page: bone on ink, scarlet and copper. For Neovim 0.10 or newer. To install it with its start page:
--   curl -fL --create-dirs "https://raw.githubusercontent.com/jwinpbe/lacra/main/bnvim/{colors,plugin}/bnvim.lua" -o "$HOME/.config/nvim/#1/bnvim.lua"
-- Then put this in init.lua: vim.cmd.colorscheme 'bnvim'
-- For the colours alone, delete plugin/bnvim.lua.
vim.cmd 'highlight clear'
vim.g.colors_name = 'bnvim'

local ink, paper, bright, rest, faint, edge = '#0e0e0e', '#dcd1bd', '#f3ecdf', '#9a9085', '#857c72', '#6a635c'
local red, blood, copper, sand = '#f2564e', '#a3111a', '#cc784a', '#e3a982'
local line, bar, raised, picked = '#231314', '#3a1013', '#1b1615', '#4d1a20'

local groups = {
  Normal = {paper, ink}, NormalFloat = {paper, raised}, FloatBorder = {rest, raised}, FloatTitle = {copper, raised},
  Cursor = {ink, paper}, CursorLine = {nil, line}, CursorColumn = {nil, line}, ColorColumn = {nil, line},
  LineNr = {faint}, CursorLineNr = {copper, line}, SignColumn = {rest}, Folded = {rest, raised},
  EndOfBuffer = {faint}, NonText = {faint}, SpecialKey = {faint}, Conceal = {rest}, WinSeparator = {edge},
  StatusLine = {paper, bar}, StatusLineNC = {rest, raised}, WinBar = {copper}, WinBarNC = {rest},
  TabLine = {rest, raised}, TabLineFill = {rest, raised}, TabLineSel = {paper, blood},

  Visual = {paper, picked}, MatchParen = {bright, blood}, Search = {ink, copper}, CurSearch = {ink, paper},
  Pmenu = {paper, raised}, PmenuSel = {bright, blood}, PmenuMatch = {copper, raised}, PmenuMatchSel = {bright, blood, bold = true},
  PmenuThumb = {nil, edge}, ComplMatchIns = {}, QuickFixLine = {copper, line},

  Comment = {rest}, Constant = {copper}, String = {copper}, Identifier = {paper}, ['@variable'] = {paper}, Function = {bright},
  Statement = {red}, Operator = {paper}, Delimiter = {paper}, PreProc = {rest}, Type = {sand}, Special = {sand},
  Title = {copper}, Directory = {copper}, Todo = {ink, copper}, Error = {red},
  ErrorMsg = {red}, WarningMsg = {copper}, MoreMsg = {copper}, OkMsg = {paper}, ModeMsg = {paper}, Question = {copper},

  DiagnosticError = {red}, DiagnosticWarn = {copper}, DiagnosticInfo = {paper}, DiagnosticHint = {rest}, DiagnosticOk = {paper},
  DiffAdd = {nil, '#25221d'}, DiffChange = {nil, '#2e1c12'}, DiffDelete = {red, bar}, DiffText = {bright, '#6b3518'},
  Added = {paper}, Changed = {copper}, Removed = {red},
}
for name, colours in pairs(groups) do vim.api.nvim_set_hl(0, name, {fg = colours[1], bg = colours[2], bold = colours.bold}) end

-- What draws a line under text and leaves its colour alone.
for name, colour in pairs {
  DiagnosticUnderlineError = red, DiagnosticUnderlineWarn = copper, DiagnosticUnderlineInfo = paper, DiagnosticUnderlineHint = rest,
  DiagnosticUnderlineOk = paper, SpellBad = red, SpellCap = copper, SpellLocal = rest, SpellRare = rest,
} do vim.api.nvim_set_hl(0, name, {undercurl = true, sp = colour}) end
