// Refused: a safe function can't call one that isn't, or use a raw pointer.
// An unsafe block takes responsibility for it: unsafe { return read(p); }
#feature on safety

int read(const int* p) {
  return *p;
}

int first(const int* p) safe {
  return read(p);
}
