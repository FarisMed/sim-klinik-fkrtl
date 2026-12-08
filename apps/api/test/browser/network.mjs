import { Socket, _normalizeArgs } from 'node:net';

// Defense in depth for local Node HTTP/TCP. CI also isolates native code and subprocesses.
export function restrictNodeSockets() {
  const connect = Socket.prototype.connect;
  Socket.prototype.connect = function (...args) {
    const [options] = Array.isArray(args[0]) ? args[0] : _normalizeArgs(args);
    if (options.path || options.host !== '127.0.0.1' || Number(options.port) !== 55432 ||
        options.lookup || options.socket || options.fd !== undefined) {
      throw Object.assign(new Error('Browser UAT blocked backend socket destination.'), { code: 'UAT_EGRESS_BLOCKED' });
    }
    return Reflect.apply(connect, this, args);
  };
}
