// POST /api/logout → cierra la sesión en este dispositivo
const { setSession, send } = require("./_lib");

module.exports = async (req, res) => {
  setSession(res, "");
  send(res, 200, { ok: true });
};
