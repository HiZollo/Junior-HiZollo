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
import fs from "node:fs"
import path from "node:path"
import { minify } from "terser"

const root = path.join(__dirname, "../../..")
const corePath = path.join(root, "src/features/hzscript/core.js")
const distPath = path.join(root, "dist/src/features/hzscript/core.js")

if (!fs.existsSync(corePath)) {
  console.error(`${corePath} does not exist.`)
  process.exit(1)
}

const content = fs.readFileSync(corePath, "utf-8")

;(async () => {
  const result = await minify(content)

  if (!result.code) {
    throw new Error("Minification produced empty output")
  }

  fs.mkdirSync(path.dirname(distPath), { recursive: true })
  fs.writeFileSync(distPath, result.code, "utf-8")

  console.log('Done!')
})().catch((error) => {
  console.error(error)
  process.exit(1)
})
