function requireAdmin(req, res, next) {
  const user = req.prismaUser;

  if (!user?.role?.name) {
    return res.status(403).json({ ok: false, message: "Role missing" });
  }

  if (user.role.name !== "Admin") {
    return res.status(403).json({ ok: false, message: "Admin only" });
  }

  next();
}

module.exports = { requireAdmin };
