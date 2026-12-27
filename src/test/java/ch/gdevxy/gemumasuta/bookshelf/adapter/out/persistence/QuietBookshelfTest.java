package ch.gdevxy.gemumasuta.bookshelf.adapter.out.persistence;

import ch.gdevxy.gemumasuta.TestDatabase;
import ch.gdevxy.gemumasuta.bookshelf.application.ReadingRoom;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.context.annotation.Import;
import org.springframework.modulith.test.ApplicationModuleTest;
import org.springframework.modulith.test.ApplicationModuleTest.BootstrapMode;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** Nobody reads books here, so that a test decides who reads which page. */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@ApplicationModuleTest(mode = BootstrapMode.DIRECT_DEPENDENCIES, module = "bookshelf")
@Import({TestDatabase.class, Library.class})
@ActiveProfiles("test")
@MockitoBean(types = ReadingRoom.class)
@interface QuietBookshelfTest {
}
