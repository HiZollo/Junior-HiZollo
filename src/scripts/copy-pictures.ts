/*
 *
 * Copyright 2026 HiZollo Dev Team <https://github.com/hizollo>
 *
 * This file is a part of Junior HiZollo.
 *
 * Junior HiZollo is free software: you can redistribute it and/or
 * modify it under the terms of the GNU General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * Junior HiZollo is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with Junior HiZollo. If not, see <https://www.gnu.org/licenses/>.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.join(__dirname, "../../..");
const picturesPath = path.join(root, "src/pictures");
const distPath = path.join(root, "dist/src/pictures");

if (!fs.existsSync(picturesPath)) {
  console.error(`${picturesPath} does not exist.`);
  process.exit(1);
}

fs.rmSync(distPath, { recursive: true, force: true });
fs.cpSync(picturesPath, distPath, { recursive: true });
