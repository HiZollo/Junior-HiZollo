import fs from 'node:fs';
import path from 'node:path';
import { Compiler } from '@hizollo/hzscript';
import { useStdlib } from '@hizollo/hzscript-stdlib';

const coreCode = fs.readFileSync(path.join(__dirname, './core.js'));

export const compiler = new Compiler({
  includes: {
    core: `code:${coreCode}`,
    ...useStdlib(['Math', 'io', 'time'])
  },
  disabledFunctions: []
})
