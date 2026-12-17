<?php

declare(strict_types=1);

namespace Igniter\Local\Database\Factories;

use Igniter\Flame\Database\Factories\Factory;
use Igniter\Local\Models\Review;
use Override;

class ReviewFactory extends Factory
{
    protected $model = Review::class;

    #[Override]
    public function definition(): array
    {
        return [
            'location_id' => fake()->numberBetween(1, 200),
            'customer_id' => fake()->numberBetween(1, 200),
            'reviewable_id' => fake()->numberBetween(1, 200),
            'reviewable_type' => 'orders',
            'author' => fake()->name,
            'quality' => fake()->numberBetween(0, 6),
            'delivery' => fake()->numberBetween(0, 6),
            'service' => fake()->numberBetween(0, 6),
            'review_text' => fake()->text(),
            'review_status' => 1,
        ];
    }
}
