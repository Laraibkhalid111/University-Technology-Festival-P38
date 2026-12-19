// Phase 1 development and maintenance never follow a remote MongoDB target.
export function localDatabaseUri(value, setting = "TASK3_LOCAL_MONGODB_URI") {
  const uri = String(value ?? "").trim();
  if (!/^mongodb:\/\/127\.0\.0\.1:\d{1,5}\/fifth_dimension_(?:task3|test)(?:_[a-z0-9]+)*(?:\?replicaSet=[a-zA-Z0-9_-]+)?$/.test(uri)) {
    throw new Error(setting + " must name an isolated fifth_dimension_task3 or fifth_dimension_test database on 127.0.0.1 with an explicit port.");
  }
  return uri;
}

export const localDatabaseOptions = { directConnection: true, serverSelectionTimeoutMS: 5000 };
