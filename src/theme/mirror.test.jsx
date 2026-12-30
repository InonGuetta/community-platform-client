// @vitest-environment jsdom
import { test, expect } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Alert from "@mui/material/Alert";
import Autocomplete from "@mui/material/Autocomplete";
import Avatar from "@mui/material/Avatar";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import IconButton from "@mui/material/IconButton";
import InputAdornment from "@mui/material/InputAdornment";
import LinearProgress from "@mui/material/LinearProgress";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import MenuItem from "@mui/material/MenuItem";
import MenuList from "@mui/material/MenuList";
import Slider from "@mui/material/Slider";
import Switch from "@mui/material/Switch";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import TextField from "@mui/material/TextField";
import { buildTheme } from "./theme";

// The app draws rtl without the stylis flip plugin, so a side the library names
// in its styles (margin-left, right: 9px, text-align: left) is the wrong one in
// Hebrew until theme.js corrects it: a gap between a slider's line and its
// thumb, an alert's icon against its words, a field's arrow where its text
// begins. So each library component the app uses is drawn here in both
// directions, and one has to be the other's mirror image. jsdom lays nothing
// out; the sides are read off the style rules, by the cascade.

const icon = <svg />;
const words = ["one", "two", "three"];
const list = (props) => (
  <Autocomplete options={words} groupBy={(word) => word[0]} renderInput={(params) => <TextField {...params} label="Name" helperText="Help" />} {...props} />
);

const drawings = {
  Accordion: <Accordion expanded><AccordionSummary expandIcon={icon}>Title</AccordionSummary><AccordionDetails>Text</AccordionDetails></Accordion>,
  Alert: <><Alert onClose={() => {}}>Text</Alert><Alert action={<Button size="small">Again</Button>}>Text</Alert></>,
  Autocomplete: <>{list({ open: true, value: "one" })}{list({ size: "small", value: "one" })}{list({})}{list({ freeSolo: true })}{list({ multiple: true, value: ["one", "two"] })}</>,
  Button: ["small", "medium", "large"].map((size) => <Button key={size} size={size} startIcon={icon} endIcon={icon}>Press</Button>),
  Chip: ["small", "medium"].map((size) => <div key={size}><Chip size={size} icon={icon} label="Tag" onDelete={() => {}} /><Chip size={size} avatar={<Avatar>A</Avatar>} label="Name" /></div>),
  Dialog: <Dialog open><DialogTitle>Title</DialogTitle><DialogContent>Text</DialogContent><DialogActions><Button>No</Button><Button>Yes</Button></DialogActions></Dialog>,
  FormControlLabel: <FormControlLabel control={<Checkbox />} label="Remember" />,
  IconButton: ["small", "medium"].map((size) => <div key={size}><IconButton size={size} edge="start">{icon}</IconButton><IconButton size={size} edge="end">{icon}</IconButton></div>),
  LinearProgress: <LinearProgress variant="determinate" value={30} />,
  List: <List><ListItem>Text</ListItem><ListItemButton><ListItemIcon>{icon}</ListItemIcon><ListItemText primary="First" secondary="Second" /></ListItemButton></List>,
  Menu: <MenuList><MenuItem><ListItemIcon>{icon}</ListItemIcon>First</MenuItem><MenuItem selected>Second</MenuItem></MenuList>,
  Slider: [0, 40, 100].map((value) => <Slider key={value} value={value} />),
  Switch: ["small", "medium"].map((size) => <div key={size}><Switch size={size} checked /><Switch size={size} /></div>),
  Tabs: <Tabs value={0}><Tab label="First" /><Tab label="Second" /></Tabs>,
  TextField: ["small", "medium"].map((size) => (
    <div key={size}>
      <TextField size={size} label="Name" helperText="Help" />
      <TextField size={size} multiline label="Text" />
      <TextField size={size} select label="Kind" defaultValue="a"><MenuItem value="a">A</MenuItem></TextField>
      <TextField size={size} InputProps={{ startAdornment: <InputAdornment position="start">{icon}</InputAdornment> }} />
      <TextField size={size} InputProps={{ endAdornment: <InputAdornment position="end">{icon}</InputAdornment> }} />
    </div>
  )),
};

// How strongly a selector binds: its classes, attributes and states, then its tags.
const weigh = (selector) => {
  const bare = selector.replace(/:(not|is)\(/g, " ");
  return (bare.match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g)?.length ?? 0) * 100 + (bare.match(/(?:^|[\s>+~])[a-z][\w-]*/g)?.length ?? 0);
};

// The rules on the page that say anything of a side, but those of a screen's
// width or a pointer, as [selectors, declarations].
const sidedRules = () =>
  [...document.querySelectorAll("style")]
    .flatMap((tag) => [...tag.textContent.replace(/@[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)])
    .map(([, selectors, body]) => [selectors.split(/,(?![^(]*\))/), body])
    .filter(([, body]) => /margin|padding|inset|left|right|text-align|transform/.test(body));

// What a list of declarations comes to, start and end told as left and right.
const settle = (body, rtl) => {
  const [start, end] = rtl ? ["right", "left"] : ["left", "right"];
  const sides = {};
  const put = (group, side, value) => { sides[group === "inset" ? side : `${group}-${side}`] = value === "0px" ? "0" : value; };
  for (const [name, value] of body.split(";").map((declaration) => declaration.split(/:(.*)/s).map((part) => part?.trim()))) {
    if (!value) continue;
    const [, group, inline, side] = name.match(/^(margin|padding|inset)(-inline)?(?:-(start|end|left|right))?$/) ?? [];
    const parts = value.split(/\s+/);
    if (side) put(group, { start, end }[side] ?? side, value);
    else if (inline) { put(group, start, parts[0]); put(group, end, parts[1] ?? parts[0]); }
    else if (group) { put(group, "right", parts[1] ?? parts[0]); put(group, "left", parts[3] ?? parts[1] ?? parts[0]); }
    else if (name === "text-align") sides[name] = { start, end }[value] ?? value;
    else if (/^(left|right|transform)$/.test(name)) sides[name] = value;
  }
  return sides;
};

// Left out: what nobody sees (a switch's own input, a field's empty outline, the
// copy a growing text field measures itself with) and what a script places.
const LEFT_OUT = ".MuiSwitch-input, fieldset, textarea[aria-hidden], .MuiPopper-root";

// Every element drawn in one direction, with its sides.
const drawn = (drawing, direction) => {
  document.documentElement.dir = direction;
  render(<ThemeProvider theme={buildTheme("light", direction)}>{drawing}</ThemeProvider>);
  const said = new Map([...document.body.querySelectorAll(`*:not(${LEFT_OUT})`)].map((el) => [el, []]));
  sidedRules().forEach(([selectors, body], order) => {
    for (const selector of selectors.filter((one) => !one.includes("::"))) {
      for (const el of document.body.querySelectorAll(selector)) said.get(el)?.push({ body, weight: weigh(selector), order });
    }
  });
  const found = [...said].map(([el, rules]) => ({
    name: `${el.tagName.toLowerCase()} ${[...el.classList].filter((c) => c.startsWith("Mui")).slice(0, 3).join(" ")}`,
    sides: settle([...rules.sort((a, b) => a.weight - b.weight || a.order - b.order).map((rule) => rule.body), el.getAttribute("style")].join(";"), direction === "rtl"),
  }));
  cleanup();
  return found;
};

const other = { left: "right", right: "left" };
const mirrored = ({ name, sides }) => ({
  name,
  sides: Object.fromEntries(Object.entries(sides).map(([side, value]) => {
    if (side === "text-align") return [side, other[value] ?? value];
    if (side === "transform") return [side, value.replace(/(translateX?\()(-?)([\d.]*[1-9])/, (_, open, minus, n) => `${open}${minus ? "" : "-"}${n}`)];
    return [side.replace(/left|right/, (one) => other[one]), value];
  })),
});

// A line an element, without what says nothing, so a failure names what is off.
const told = ({ name, sides }) =>
  `${name}: ${Object.keys(sides).filter((side) => !["0", "auto", "none"].includes(sides[side])).sort().map((side) => `${side} ${sides[side]}`).join(", ")}`;

test.each(Object.entries(drawings))("%s in rtl is the mirror image of itself in ltr", (_, drawing) => {
  const ltr = drawn(drawing, "ltr");
  expect(ltr.length).toBeGreaterThan(1);
  expect(drawn(drawing, "rtl").map(told)).toEqual(ltr.map(mirrored).map(told));
});

// The library styles a small switch from selectors stronger than the theme's
// own, so what counts is what the thumb comes to once both are applied — by the
// cascade, which jsdom's getComputedStyle does not weigh.
const cascaded = (el) => {
  const said = [...document.querySelectorAll("style")]
    .flatMap((tag) => [...tag.textContent.replace(/@[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)])
    .flatMap(([, selectors, body], order) => selectors.split(/,(?![^(]*\))/)
      .filter((one) => !one.includes("::") && el.matches(one))
      .map((one) => ({ body, weight: weigh(one), order })))
    .sort((a, b) => a.weight - b.weight || a.order - b.order);
  return Object.fromEntries(said.flatMap(({ body }) => body.split(";").map((line) => line.split(/:(.*)/s).slice(0, 2).map((part) => part?.trim()))));
};

test.each(["small", "medium"])("a %s switch's thumb stays inside its track, on and off", (size) => {
  for (const direction of ["ltr", "rtl"]) {
    const { container } = render(
      <ThemeProvider theme={buildTheme("light", direction)}><Switch size={size} checked readOnly /></ThemeProvider>
    );
    const [root, base, thumb] = ["root", "switchBase", "thumb"].map((part) => cascaded(container.querySelector(`.MuiSwitch-${part}`)));
    const air = parseFloat(base.margin) + parseFloat(base.padding);
    const travel = Math.abs(parseFloat(base.transform.match(/translateX\((.*)px\)/)[1]));
    expect(air * 2 + parseFloat(thumb.height)).toBe(parseFloat(root.height));
    expect(air * 2 + parseFloat(thumb.width) + travel).toBe(parseFloat(root.width));
    cleanup();
  }
});
