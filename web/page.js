// The page itself: its canvases, its sound, and what kind of screen and player it has.
import { makeSound } from './sound.js';

export const $ = (id) => document.getElementById(id);
export const STEP = 1 / 60;
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const touchy = matchMedia('(hover: none) and (pointer: coarse)');
export const query = new URLSearchParams(location.search);

export const liquid = $('liquid'), marks = $('marks'), pen = marks.getContext('2d');
export const sound = makeSound();
