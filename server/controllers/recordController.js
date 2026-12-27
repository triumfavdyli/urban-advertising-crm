export const listWith = (list) => async (req, res) => {
  res.json(await list(req.filters, req.user));
};

export const createWith = (create) => async (req, res) => {
  const { id } = await create(req.body, req.user);
  res.status(201).json({ id });
};

export const changeWith = (change) => async (req, res) => {
  const { id } = await change(req.params.id, req.body, req.user);
  res.json({ id });
};

export const removeWith = (remove) => async (req, res) => {
  await remove(req.params.id, req.user);
  res.status(204).end();
};

export const getWith = (get) => async (req, res) => {
  res.json(await get(req.params.id, req.user));
};

export const optionsWith = (getOptions) => async (req, res) => {
  res.json(await getOptions(req.user));
};
