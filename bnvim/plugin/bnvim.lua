-- BNVim's start page, when Neovim starts with nothing to open: a drop of blood falls, and the blot it leaves is a moth. Below it are the last files you had open.
-- Half of the moth and its middle, two squares to a line, because a terminal draws them in half blocks. docs/command.js has the same two.
local blots = {[[
b.........bb...
bbbb........b..
bdbbbbb......b.
.bddbbbbbb...b.
.bbdbppppbbb..b
..bbprkkrpbbbbd
..bdprkkrpbbbdd
..bbbppppbbdbdd
b..bddbbddbbbdd
....bbbbbbbbbdd
....bbppppbbbdd
..b.bprkkrpdb.d
.....prkkrpdb.d
.....bppppbbb..
b.....bbbbbb...
...b....bbb....]], [[
b....bb..
bbb....b.
bdbbbb.b.
.bbpppb.b
..bpkpbbd
..bpppbdd
b..bbbbdd
...bpkpbd
...bpppb.
.b..bbb..]]}
local inks = {b = '#a3111a', d = '#650a10', p = '#dcd1bd', r = '#d9222b', k = '#0e0e0e'}
local api, fn, ns = vim.api, vim.fn, vim.api.nvim_create_namespace 'bnvim'

--- The ink at `x`, `y` of a blot, `t` seconds in.
local function ink(half, x, y, t)
  local mid = #half[1] - 1
  if t < .3 then
    local drop = math.floor((t / .3) ^ 2 * #half / 2) - 1
    return x == mid and (y == drop or y == drop + 1) and 'b' or nil
  end
  x = math.min(x, mid * 2 - x)
  local c, far = half[y + 1]:sub(x + 1, x + 1), math.sqrt((x - mid) ^ 2 + (y - #half / 2) ^ 2) / mid
  if c == '.' or t < .3 + far * far * .35 + (x * 7 + y * 3) % 5 * .03 * far then return end
  -- The upper eyes open before the lower ones, each from its middle.
  return c:find '[prk]' and t < .95 + y / #half * .3 + (c == 'p' and .08 or 0) and 'b' or c
end

--- The last files that are still there, but not the messages Git had you write.
local function recent()
  local files = {}
  for _, path in ipairs(vim.v.oldfiles) do
    if #files == 5 then break end
    if not path:find '/%.git/' and fn.filereadable(path) == 1 then files[#files + 1] = path end
  end
  return files
end

--- A path in at most `room` columns: from home, then with its folders cut to a letter, then without its start.
local function short(path, room)
  room = math.max(1, room)
  path = fn.fnamemodify(path, ':~')
  if fn.strdisplaywidth(path) > room then path = fn.pathshorten(path) end
  while fn.strdisplaywidth(path) > room do path = '…' .. fn.strcharpart(path, 2) end
  return path
end

local function start()
  local buf, win, files = api.nvim_get_current_buf(), api.nvim_get_current_win(), recent()
  local half, big, menu, top, left, side
  local began, inked = vim.uv.hrtime(), {}
  vim.bo.buftype, vim.bo.bufhidden, vim.bo.buflisted, vim.bo.swapfile, vim.bo.filetype = 'nofile', 'wipe', false, false, 'bnvim'
  -- These belong to this buffer in this window, so the file you open has your own.
  for name, value in pairs {
    number = false, relativenumber = false, cursorline = false, cursorcolumn = false, list = false, spell = false, wrap = false, signcolumn = 'no', foldcolumn = '0',
    colorcolumn = '', statuscolumn = '', scrolloff = 0, fillchars = 'eob: ', statusline = ' ', winhighlight = 'StatusLine:Normal,StatusLineNC:Normal',
  } do vim.wo[win][0][name] = value end

  local function draw()
    local t, here = (vim.uv.hrtime() - began) / 1e9, fn.line '.'
    api.nvim_buf_clear_namespace(buf, ns, 0, -1)
    for y = 0, half and #half - 1 or -1, 2 do
      local cells = {}
      for x = 0, #half[1] * 2 - 2 do
        local a, b = ink(half, x, y, t), ink(half, x, y + 1, t)
        local name = 'BNVim' .. (a or '_') .. (b or '_')
        if not inked[name] then
          api.nvim_set_hl(0, name, {fg = inks[a or b], bg = a and inks[b]})
          inked[name] = true
        end
        cells[#cells + 1] = {a and '▀' or b and '▄' or ' ', name}
      end
      api.nvim_buf_set_extmark(buf, ns, top + y / 2, 0, {virt_text = cells, virt_text_win_col = left})
    end
    if big then api.nvim_buf_set_extmark(buf, ns, menu - 2, 0, {end_row = menu - 1, hl_group = 'Title'}) end
    for row = menu, menu + #files do
      local size = #fn.getline(row + 1)
      if size >= 2 then api.nvim_buf_set_extmark(buf, ns, row, size - 2, {end_col = size - 1, hl_group = 'String'}) end
      if row + 1 == here and side < size then api.nvim_buf_set_extmark(buf, ns, row, side, {end_col = size, hl_group = 'CursorLine'}) end
    end
  end

  local function lay()
    local rows, cols, names, wide = api.nvim_win_get_height(win), api.nvim_win_get_width(win), {}, 19
    for i, path in ipairs(files) do names[i] = short(path, math.min(60, cols - 8)) end
    names[#names + 1] = 'quit'
    for _, name in ipairs(names) do wide = math.max(wide, fn.strdisplaywidth(name)) end
    big = rows >= #names + 11 and cols > 30
    half = (big or rows >= #names + 6) and vim.split(blots[big and 1 or 2], '\n')
    menu = half and #half / 2 + (big and 3 or 1) or 0
    top = math.max(0, math.floor((rows - menu - #names) / 2))
    menu, side = menu + top, math.max(0, math.floor((cols - wide - 4) / 2))
    left = half and math.max(0, math.floor((cols - #half[1] * 2 + 1) / 2))
    local text = {}
    for i = 1, menu do text[i] = '' end
    if big then text[menu - 1] = (' '):rep(math.floor((cols - 5) / 2)) .. 'BNVim' end
    for i, name in ipairs(names) do
      text[menu + i] = (' '):rep(side + 1) .. name .. (' '):rep(wide - fn.strdisplaywidth(name) + 1) .. (i > #files and 'q' or i) .. ' '
    end
    vim.bo[buf].modifiable = true
    api.nvim_buf_set_lines(buf, 0, -1, false, text)
    vim.bo[buf].modifiable, vim.bo[buf].modified = false, false
    api.nvim_win_set_cursor(win, {menu + 1, side + 1})
    draw()
  end

  local function open(i)
    if not files[i] then return vim.cmd 'quit' end
    vim.cmd {cmd = 'edit', args = {files[i]}, magic = {file = false, bar = false}}
  end
  local function key(name, i) vim.keymap.set('n', name, function() open(i or fn.line '.' - menu) end, {buffer = buf, nowait = true}) end
  key '<CR>'
  key('q', #files + 1)
  for i in ipairs(files) do key(tostring(i), i) end
  -- However it moves, the cursor stays on the list.
  api.nvim_create_autocmd('CursorMoved', {buffer = buf, callback = function()
    api.nvim_win_set_cursor(win, {math.max(menu + 1, math.min(fn.line '.', menu + #files + 1)), side + 1})
    draw()
  end})
  api.nvim_create_autocmd('VimResized', {buffer = buf, callback = lay})
  lay()
  local timer = vim.uv.new_timer()
  timer:start(16, 16, vim.schedule_wrap(function()
    if timer:is_closing() then return end
    if api.nvim_get_current_buf() == buf then draw() end
    if vim.uv.hrtime() - began > 1.5e9 or not api.nvim_buf_is_valid(buf) then timer:close() end
  end))
end

local piped = false
api.nvim_create_autocmd('StdinReadPre', {callback = function() piped = true end})
-- It waits for the others, so another start page, a session or a file tree has the window first.
api.nvim_create_autocmd('UIEnter', {once = true, callback = vim.schedule_wrap(function()
  local empty = api.nvim_buf_line_count(0) == 1 and fn.getline(1) == '' and not vim.bo.modified
  if not piped and fn.argc() == 0 and empty and fn.bufname() == '' and vim.bo.buftype == '' and vim.bo.filetype == '' and #api.nvim_list_wins() == 1 then start() end
end)})
