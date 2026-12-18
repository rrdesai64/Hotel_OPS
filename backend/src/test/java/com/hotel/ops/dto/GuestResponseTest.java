package com.hotel.ops.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.hotel.ops.model.Guest;
import com.hotel.ops.model.IdentityType;
import org.junit.jupiter.api.Test;

class GuestResponseTest {

    @Test
    void maskKeepsOnlyLastFourCharactersWithFixedPrefix() {
        assertThat(GuestResponse.mask("X0000001")).isEqualTo("****0001");
        assertThat(GuestResponse.mask("ID-1234567890")).isEqualTo("****7890");
        assertThat(GuestResponse.mask("AB1")).isEqualTo("****");
        assertThat(GuestResponse.mask(null)).isNull();
    }

    @Test
    void listItemMasksButDetailDoesNot() {
        Guest g = new Guest();
        g.setGuestCode("G-1");
        g.setFullName("Test");
        g.setPhone("9000000000");
        g.setIdentityType(IdentityType.PASSPORT);
        g.setIdentityReference("P12345678");
        assertThat(GuestResponse.listItem(g).identityReference()).isEqualTo("****5678");
        assertThat(GuestResponse.from(g).identityReference()).isEqualTo("P12345678");
    }
}
