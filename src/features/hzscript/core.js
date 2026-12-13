var _buffer="";

function _start(){}

function _flush() { 
  process.stdout.write(_buffer);
  _buffer="";
}

function _write(text) {
  _buffer += text;
  if(_buffer.length > 1024) _flush();
}

function _panic(e) {
  _flush();
  if (e.name === 'HZSRuntimeError') {
    switch (e.code) {
      case "MODULE_FUNCTION_DISABLED":
        process.stderr.write(`錯誤：呼叫了被禁用的模組函式 ${e.data.name}`)
        break;
      case "MODULE_FUNCTION_NOT_FOUND":
        process.stderr.write(`錯誤：找不到名為 ${e.data.fn} 的函式`)
        break;
      case "NOT_A_MODULE_FUNCTION":
        process.stderr.write(`錯誤：找不到名為 ${e.data.name} 的函式`)
        break;
      case "INVALID_ARRAY_INDEX":
        process.stderr.write(`錯誤：${e.data.received} 是不正確的陣列索引`)
        break;
      case "INVALID_STATE_INDEX":
        process.stderr.write(`錯誤：${e.data.received} 是不正確的 State 索引`)
        break;
      case "STATE_SIZE_LIMIT":
        process.stderr.write(`錯誤：State 索引超過上限 ${e.data.max}`)
        break;
      case "EMPTY_STATE":
        switch(e.data.operation) {
          case "access": process.stderr.write(`錯誤：無法存取空的 State`); break;
          case "set": process.stderr.write(`錯誤：無法在空的 State 設定值`); break;
          default: process.stderr.write(`錯誤：State 容器是空的`);
        }
        break;
      case "INVALID_STATE_REMOVE_COUNT":
        process.stderr.write(`錯誤：${e.data.received} 不是正確的移除量`)
        break;
      case "INCORRECT_CONTAINER":
        process.stderr.write(`錯誤：應傳入 ${e.data.expect} 容器，卻得到 ${e.data.received}`)
        break;
      case "INVALID_FORMAT_TEMPLATE":
        process.stderr.write(`格式字串的型別必須是字串，卻得到 ${e.data.received}`)
        break;
      case "MODULE_NOT_IMPORTED":
        process.stderr.write(`錯誤：${e.data.source} 需要 ${e.data.requires} 模組卻未被引入`)
        break;
      case "UNSAFE_UNWRAP":
        process.stderr.write(`錯誤：對發生錯誤的 Safe 容器強行取值。`)
        break;
      default:
        process.stderr.write("錯誤：" + e.message + "\n");
    }
  } else {
    process.stderr.write("執行時出現了未知問題，請聯繫管理員");
  }
  process.exitCode = 1;
}

function _end() { _flush() }

