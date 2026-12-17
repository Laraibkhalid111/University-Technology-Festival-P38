// Transactions need a replica set or a sharded cluster.
// A standalone MongoDB server cannot run them, so the app refuses to use one.

export async function supportsTransactions(connection) {
  const hello = await connection.db.admin().command({ hello: 1 });
  return Boolean(hello.setName) || hello.msg === "isdbgrid";
}

export async function assertTransactionSupport(connection) {
  if (!(await supportsTransactions(connection))) {
    throw new Error(
      "MongoDB must run as a replica set or sharded cluster so the app can use transactions. " +
        "A standalone server is not supported."
    );
  }
}
