// A choice type is Rust's enum with data. Remove a case from the match, and
// the compiler reports what isn't covered.
#feature on safety
#include <std2.h>

struct circle { int radius; };
struct square { int side; };

choice shape {
  circle(circle),
  square(square),
  empty,
};

int area(const shape^ s) safe {
  return match (*s) {
    .circle(^c) => 3 * c->radius * c->radius;
    .square(^q) => q->side * q->side;
    .empty => 0;
  };
}

int main() safe {
  shape s = .square(square{4});
  std2::println("area {}", area(s));
}
