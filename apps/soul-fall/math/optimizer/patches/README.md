# Optimizer patches

`main.rs.patch` — in `optimization_program/src/main.rs`, change `print_information` to print
`min(10, show_pigs.len())` distributions instead of a fixed count.

Save your diff here as `main.rs.patch` (`git diff > main.rs.patch` in the SDK) so it can be re-applied after SDK updates.
