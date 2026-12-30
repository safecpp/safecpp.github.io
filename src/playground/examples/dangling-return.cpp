// Refused: the local variable is gone when the function returns.
// To fix it, return the int by value.
#feature on safety

auto answer() safe -> const int^/static {
  int n = 42;
  return ^const n;
}

int main() safe {
  return *answer();
}
